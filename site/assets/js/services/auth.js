/**
 * Accounts & sessions (prototype). Passwords are salted + hashed (PBKDF2 via WebCrypto when available).
 * Phase 2: replace with server auth (email verification, OAuth, httpOnly session cookies).
 */
import { db, latency } from './db.js';
import { local, session } from '../lib/storage.js';
import { bus, EVT } from '../lib/bus.js';
import { uid, randomSalt, hashPassword } from '../lib/id.js';
import { isEmail, isUSPhone, isStrongEnough, digits } from '../lib/validate.js';
import { formatPhone } from '../lib/format.js';
import { waiver } from '../config/policies.js';
import { notify } from './notifications.js';
import { today } from '../lib/time.js';

const SESSION_KEY = 'session';

export class AuthError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

const normEmail = (e = '') => e.trim().toLowerCase();

function readSession() {
  return local.get(SESSION_KEY) || session.get(SESSION_KEY);
}

function writeSession(userId, remember) {
  const s = { userId, createdAt: new Date().toISOString(), remember: Boolean(remember), device: navigator.userAgent };
  local.remove(SESSION_KEY);
  session.remove(SESSION_KEY);
  (remember ? local : session).set(SESSION_KEY, s);
  bus.emit(EVT.AUTH, currentUser());
}

export function currentUser() {
  const s = readSession();
  if (!s) return null;
  const user = db.get('users', s.userId);
  return user ? publicUser(user) : null;
}

export const currentSession = () => readSession();

/** Strip secrets before handing a user record to views. */
export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, salt, ...rest } = user;
  return rest;
}

export const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(' ');

export async function signUp(input) {
  await latency(400, 800);
  const errors = {};
  const email = normEmail(input.email);
  if (!input.firstName?.trim()) errors.firstName = 'Enter your first name.';
  if (!input.lastName?.trim()) errors.lastName = 'Enter your last name.';
  if (!isEmail(email)) errors.email = 'Enter a valid email address.';
  else if (db.find('users', (u) => u.email === email)) errors.email = 'An account with this email already exists. Try logging in.';
  if (!isUSPhone(input.phone)) errors.phone = 'Enter a valid US mobile number.';
  if (!isStrongEnough(input.password)) errors.password = 'Use 8+ characters with upper & lower case letters and a number.';
  if (!input.acceptTerms) errors.acceptTerms = 'Please accept the terms and facility waiver to continue.';
  if (Object.keys(errors).length) {
    const err = new AuthError('Please fix the highlighted fields.');
    err.fields = errors;
    throw err;
  }

  const salt = randomSalt();
  const now = new Date().toISOString();
  const user = db.insert('users', {
    id: uid('usr'),
    email,
    passwordHash: await hashPassword(input.password, salt),
    salt,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    phone: formatPhone(digits(input.phone)),
    avatar: null,
    player: { role: input.role || '', battingHand: '', bowlingStyle: '', level: '', club: '' },
    emergencyContact: { name: '', phone: '' },
    address: { line1: '', city: '', state: 'TX', zip: '' },
    prefs: { emailReminders: true, smsReminders: true, marketing: Boolean(input.marketing), weatherAlerts: true },
    waiver: input.acceptTerms ? { version: waiver.version, signedAt: now, signedBy: `${input.firstName.trim()} ${input.lastName.trim()}` } : null,
    defaultPaymentMethodId: null,
    createdAt: now,
    lastLoginAt: now,
  });
  notify(user.id, {
    kind: 'welcome',
    title: `Welcome to GSC, ${user.firstName}!`,
    body: 'Your account is ready. Book a lane, save a card and manage everything from your dashboard.',
    link: '#/book',
  });
  writeSession(user.id, true);
  return publicUser(user);
}

export async function logIn({ email, password, remember = true }) {
  await latency(350, 700);
  const user = db.find('users', (u) => u.email === normEmail(email));
  if (!user) throw new AuthError('We couldn’t find an account with that email.', 'email');
  const hash = await hashPassword(password || '', user.salt);
  if (hash !== user.passwordHash) throw new AuthError('Incorrect password. Try again or reset it.', 'password');
  db.update('users', user.id, { lastLoginAt: new Date().toISOString() });
  writeSession(user.id, remember);
  return publicUser(user);
}

export function logOut() {
  local.remove(SESSION_KEY);
  session.remove(SESSION_KEY);
  bus.emit(EVT.AUTH, null);
}

export async function updateProfile(userId, patch) {
  await latency(300, 600);
  const errors = {};
  if ('firstName' in patch && !patch.firstName?.trim()) errors.firstName = 'First name is required.';
  if ('lastName' in patch && !patch.lastName?.trim()) errors.lastName = 'Last name is required.';
  if ('email' in patch) {
    const email = normEmail(patch.email);
    if (!isEmail(email)) errors.email = 'Enter a valid email address.';
    else if (db.find('users', (u) => u.email === email && u.id !== userId)) errors.email = 'That email is used by another account.';
    patch.email = email;
  }
  if ('phone' in patch) {
    if (!isUSPhone(patch.phone)) errors.phone = 'Enter a valid US mobile number.';
    else patch.phone = formatPhone(digits(patch.phone));
  }
  if (patch.emergencyContact?.phone && !isUSPhone(patch.emergencyContact.phone)) {
    errors['emergencyContact.phone'] = 'Enter a valid phone number.';
  } else if (patch.emergencyContact?.phone) {
    patch.emergencyContact.phone = formatPhone(digits(patch.emergencyContact.phone));
  }
  if (patch.address?.zip && !/^\d{5}(-\d{4})?$/.test(patch.address.zip)) errors['address.zip'] = 'Enter a valid ZIP code.';
  if (Object.keys(errors).length) {
    const err = new AuthError('Please fix the highlighted fields.');
    err.fields = errors;
    throw err;
  }
  const updated = db.update('users', userId, (u) => ({
    ...u,
    ...patch,
    player: { ...u.player, ...(patch.player || {}) },
    emergencyContact: { ...u.emergencyContact, ...(patch.emergencyContact || {}) },
    address: { ...u.address, ...(patch.address || {}) },
    prefs: { ...u.prefs, ...(patch.prefs || {}) },
    updatedAt: new Date().toISOString(),
  }));
  bus.emit(EVT.AUTH, publicUser(updated));
  return publicUser(updated);
}

export async function changePassword(userId, { current, next }) {
  await latency(400, 700);
  const user = db.get('users', userId);
  if ((await hashPassword(current || '', user.salt)) !== user.passwordHash) {
    throw new AuthError('Your current password is incorrect.', 'current');
  }
  if (!isStrongEnough(next)) throw new AuthError('Use 8+ characters with upper & lower case letters and a number.', 'next');
  if (current === next) throw new AuthError('Choose a password you haven’t used here before.', 'next');
  const salt = randomSalt();
  db.update('users', userId, { salt, passwordHash: await hashPassword(next, salt), passwordChangedAt: new Date().toISOString() });
  notify(userId, { kind: 'security', title: 'Password changed', body: 'Your GSC password was updated. If this wasn’t you, contact us right away.' });
}

/** Simulated reset email: returns the code so the prototype can show it. */
export async function requestPasswordReset(email) {
  await latency(500, 900);
  const user = db.find('users', (u) => u.email === normEmail(email));
  const code = String(Math.floor(100000 + Math.random() * 900000));
  session.set('reset', { email: normEmail(email), code, exists: Boolean(user), expiresAt: Date.now() + 15 * 60000 });
  return { code, exists: Boolean(user) };
}

export async function resetPassword({ email, code, password }) {
  await latency(400, 700);
  const pending = session.get('reset');
  if (!pending || pending.email !== normEmail(email) || Date.now() > pending.expiresAt) {
    throw new AuthError('This reset code has expired. Request a new one.', 'code');
  }
  if (String(code).trim() !== pending.code) throw new AuthError('That code doesn’t match. Check the 6 digits and try again.', 'code');
  if (!pending.exists) throw new AuthError('No account exists for this email.', 'email');
  if (!isStrongEnough(password)) throw new AuthError('Use 8+ characters with upper & lower case letters and a number.', 'password');
  const user = db.find('users', (u) => u.email === normEmail(email));
  const salt = randomSalt();
  db.update('users', user.id, { salt, passwordHash: await hashPassword(password, salt), passwordChangedAt: new Date().toISOString() });
  session.remove('reset');
  notify(user.id, { kind: 'security', title: 'Password reset', body: 'Your password was reset successfully.' });
  writeSession(user.id, true);
  return publicUser(db.get('users', user.id));
}

export async function signWaiver(userId) {
  const u = db.get('users', userId);
  const updated = db.update('users', userId, {
    waiver: { version: waiver.version, signedAt: new Date().toISOString(), signedBy: fullName(u) },
  });
  bus.emit(EVT.AUTH, publicUser(updated));
  return updated.waiver;
}

export const hasCurrentWaiver = (user) => user?.waiver?.version === waiver.version;

export async function deleteAccount(userId, password) {
  await latency(500, 900);
  const user = db.get('users', userId);
  if ((await hashPassword(password || '', user.salt)) !== user.passwordHash) {
    throw new AuthError('Password is incorrect.', 'password');
  }
  const t = today();
  const upcoming = db.filter('bookings', (b) => b.userId === userId && b.status === 'confirmed' && b.date >= t);
  if (upcoming.length) {
    throw new AuthError(`Cancel your ${upcoming.length} upcoming booking${upcoming.length > 1 ? 's' : ''} before deleting your account.`);
  }
  ['paymentMethods', 'notifications', 'walletLedger'].forEach((c) => db.removeWhere(c, (r) => r.userId === userId));
  // Keep bookings & transactions for accounting, but anonymize the owner.
  db.filter('bookings', (b) => b.userId === userId).forEach((b) => db.update('bookings', b.id, { userId: 'deleted' }));
  db.filter('transactions', (x) => x.userId === userId).forEach((x) => db.update('transactions', x.id, { userId: 'deleted' }));
  db.remove('users', userId);
  logOut();
}
