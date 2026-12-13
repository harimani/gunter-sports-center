/**
 * Demo data so the prototype is explorable immediately:
 *   demo@gsc.test / Cricket@2026 → 2 saved cards, upcoming + past + cancelled bookings,
 *   a rain-out refunded as GSC credit, billing history and notifications.
 * Dates are relative to "today" in the facility timezone.
 */
import { db } from './db.js';
import { getType, getResource } from '../config/catalog.js';
import { waiver } from '../config/policies.js';
import { uid, bookingCode, receiptNumber, randomSalt, hashPassword, hashString } from '../lib/id.js';
import { today, addDays, addBusinessDays, wallToISO } from '../lib/time.js';
import { dateMed, timeRange, money } from '../lib/format.js';
import { quote } from './pricing.js';
import { getDay } from './availability.js';

export const SEED_VERSION = 4;
export const DEMO = { email: 'demo@gsc.test', password: 'Cricket@2026', firstName: 'Arjun', lastName: 'Mehta' };

/** Find a free slot near the preferred time (tries other allowed lanes and nearby starts). */
function findSlot(typeId, date, preferStart, duration, preferResource, allowed = null) {
  const day = getDay(typeId, date, { duration });
  if (day.closed) return null;
  const order = day.resources
    .filter((r) => !allowed || allowed.includes(r.resource.id))
    .sort((a, b) => (a.resource.id === preferResource ? -1 : b.resource.id === preferResource ? 1 : 0));
  const times = [...day.times].sort((a, b) => Math.abs(a - preferStart) - Math.abs(b - preferStart));
  for (const t of times) {
    for (const r of order) {
      const cell = r.cells.find((c) => c.start === t);
      if (cell?.state === 'available') return { resourceId: r.resource.id, start: t };
    }
  }
  return null;
}

export async function seedIfNeeded() {
  if (db.meta.get('seedVersion') === SEED_VERSION) return false;
  db.reset();
  await seed();
  db.meta.set('seedVersion', SEED_VERSION);
  db.meta.set('seededOn', today());
  return true;
}

async function seed() {
  const T = today();
  const salt = randomSalt();
  const userId = uid('usr');
  const createdAt = wallToISO(addDays(T, -40), 19 * 60 + 12);

  db.insert('users', {
    id: userId,
    email: DEMO.email,
    passwordHash: await hashPassword(DEMO.password, salt),
    salt,
    firstName: DEMO.firstName,
    lastName: DEMO.lastName,
    phone: '(469) 555-0142',
    avatar: null,
    player: { role: 'All-rounder', battingHand: 'Right-hand bat', bowlingStyle: 'Right-arm medium', level: 'Intermediate', club: 'Gunter Youth XI' },
    emergencyContact: { name: 'Priya Mehta', phone: '(469) 555-0199' },
    address: { line1: '', city: 'Prosper', state: 'TX', zip: '75078' },
    prefs: { emailReminders: true, smsReminders: true, marketing: false, weatherAlerts: true },
    waiver: { version: waiver.version, signedAt: createdAt, signedBy: `${DEMO.firstName} ${DEMO.lastName}` },
    defaultPaymentMethodId: null,
    createdAt,
    lastLoginAt: createdAt,
  });

  const card = (number, brand, expMonth, expYear) => ({
    id: uid('pm'),
    object: 'payment_method',
    type: 'card',
    userId,
    brand,
    last4: number.slice(-4),
    expMonth,
    expYear,
    holderName: `${DEMO.firstName} ${DEMO.lastName}`,
    postalCode: '75078',
    fingerprint: hashString(number).toString(36),
    funding: 'credit',
    behavior: 'success',
    createdAt,
  });
  const visa = db.insert('paymentMethods', card('4242424242424242', 'visa', 8, 2029));
  const mc = db.insert('paymentMethods', card('5555555555554444', 'mastercard', 3, 2028));
  db.update('users', userId, { defaultPaymentMethodId: visa.id });

  const notify = (title, body, kind, at, link = '', read = true) =>
    db.insert('notifications', { id: uid('ntf'), userId, kind, title, body, link, read, createdAt: at });

  notify('Welcome to GSC, Arjun!', 'Your account is ready. Book a lane, save a card and manage everything from your dashboard.', 'welcome', createdAt, '#/book');

  /** Create a paid booking with matching gateway + billing records. */
  function makeBooking({ date, start, duration, resourceId, players, addOns = {}, promoCode = '', method, createdOn, createdMin = 20 * 60 }) {
    const type = getType('cricket-lanes');
    const resource = getResource(type, resourceId);
    const q = quote({ typeId: type.id, resourceId, date, start, duration, addOns, promoCode });
    const at = wallToISO(createdOn, createdMin);
    const chargeId = uid('ch');
    const intentId = uid('pi');
    const receipt = receiptNumber();
    db.insert('gatewayIntents', {
      id: intentId, object: 'payment_intent', amount: q.total, currency: 'usd', customer: userId,
      paymentMethod: { id: method.id, brand: method.brand, last4: method.last4, behavior: 'success' },
      description: `${resource.name} · ${dateMed(date)}`, metadata: {}, status: 'succeeded', latestCharge: chargeId, createdAt: at,
    });
    db.insert('gatewayCharges', {
      id: chargeId, object: 'charge', amount: q.total, amountRefunded: 0, paymentIntent: intentId, customer: userId,
      receiptNumber: receipt, brand: method.brand, last4: method.last4, paid: true, captured: true, createdAt: at,
    });
    const booking = db.insert('bookings', {
      id: uid('bk'), code: bookingCode(), userId, typeId: type.id, resourceId, date, start, end: start + duration, durationMin: duration,
      players, addOns: q.addOns, notes: '',
      price: { lines: q.lines, subtotal: q.subtotal, discount: q.discount, promoCode: q.promo?.code || null, tax: q.tax, fee: q.fee, total: q.total },
      payment: { intentId, chargeId, receiptNumber: receipt, methodId: method.id, brand: method.brand, last4: method.last4, cardAmount: q.total, creditAmount: 0, paidAt: at },
      status: 'confirmed', source: 'web', createdAt: at,
    });
    const description = `${resource.name} · ${dateMed(date)} · ${timeRange(start, start + duration)}`;
    db.insert('transactions', {
      id: uid('txn'), userId, bookingId: booking.id, kind: 'charge', amount: q.total, currency: 'usd',
      method: { type: 'card', brand: method.brand, last4: method.last4 }, gatewayRef: chargeId, receiptNumber: receipt,
      status: 'succeeded', description, createdAt: at,
    });
    notify(`Booking confirmed · ${resource.name}`, `${dateMed(date)}, ${timeRange(start, start + duration)}. Total ${money(q.total)}.`, 'booking', at, `#/booking/${booking.id}`);
    return { booking, q, description, resource };
  }

  function cancel({ booking, q, description, resource }, { by, on, minute, destination, percent, reason }) {
    const at = wallToISO(on, minute);
    const fee = by === 'facility' ? 0 : q.fee;
    const refund = Math.round(((q.total - fee) * percent) / 100);
    const toCard = destination === 'credit' ? 0 : refund;
    const toCredit = refund - toCard;
    const refundIds = [];
    let expectedAt = null;
    if (toCard) {
      const reId = uid('re');
      expectedAt = addBusinessDays(on, 5);
      refundIds.push(reId);
      db.update('gatewayCharges', booking.payment.chargeId, { amountRefunded: toCard, refunded: toCard >= q.total });
      db.insert('gatewayRefunds', { id: reId, object: 'refund', amount: toCard, charge: booking.payment.chargeId, customer: userId, reason: by === 'facility' ? 'facility_closure' : 'requested_by_customer', status: 'succeeded', expectedArrival: expectedAt, createdAt: at });
      db.insert('transactions', {
        id: uid('txn'), userId, bookingId: booking.id, kind: 'refund', amount: toCard, currency: 'usd',
        method: { type: 'card', brand: booking.payment.brand, last4: booking.payment.last4 }, gatewayRef: reId, status: 'succeeded',
        expectedAt, description: `Refund · ${description}`, createdAt: at,
      });
    }
    if (toCredit) {
      const wl = db.insert('walletLedger', { id: uid('wl'), userId, amount: toCredit, reason: `${by === 'facility' ? 'Rain-out refund' : 'Refund'} for ${booking.code}`, bookingId: booking.id, createdAt: at });
      refundIds.push(wl.id);
      db.insert('transactions', {
        id: uid('txn'), userId, bookingId: booking.id, kind: 'refund', amount: toCredit, currency: 'usd', method: { type: 'credit' },
        gatewayRef: wl.id, status: 'succeeded', description: `${by === 'facility' ? 'Rain-out refund' : 'Refund'} · ${description}`, createdAt: at,
      });
    }
    db.update('bookings', booking.id, {
      status: 'cancelled',
      cancellation: { at, by, reason, hoursBefore: null, percent, refundAmount: refund, feeKept: fee, destination, toCard, toCredit, refundIds, expectedAt },
    });
    if (by === 'facility') {
      notify(`Rained out: ${resource.name} cancelled`, `${reason}. We refunded ${money(refund)} in full as GSC credit, booking fee included.`, 'weather', at, `#/booking/${booking.id}`, false);
    } else {
      notify(`Booking cancelled · ${resource.name}`, `Refund of ${money(refund)} sent to your card (5–10 business days).`, 'cancel', at, `#/booking/${booking.id}`);
    }
  }

  // 1) Customer-cancelled, refunded to card (cancelled 2 days ahead → full refund minus fee)
  const b1 = makeBooking({ date: addDays(T, -8), start: 10 * 60, duration: 60, resourceId: 'lane-1', players: 2, method: visa, createdOn: addDays(T, -12) });
  cancel(b1, { by: 'customer', on: addDays(T, -10), minute: 9 * 60, destination: 'original', percent: 100, reason: 'Schedule change' });

  // 2) Completed session
  makeBooking({ date: addDays(T, -5), start: 17 * 60, duration: 60, resourceId: 'lane-2', players: 4, method: mc, createdOn: addDays(T, -7) });

  // 3) Rain-out: GSC cancelled, refunded 100% as GSC credit
  const b3 = makeBooking({ date: addDays(T, -3), start: 19 * 60, duration: 60, resourceId: 'lane-4', players: 2, addOns: { 'bowling-machine': 1 }, method: visa, createdOn: addDays(T, -6) });
  cancel(b3, { by: 'facility', on: addDays(T, -3), minute: 14 * 60, destination: 'credit', percent: 100, reason: 'Heavy rain: lanes closed for player safety' });

  // 4) Upcoming in 2 days: machine lane, 2 hrs
  const d4 = addDays(T, 2);
  const s4 = findSlot('cricket-lanes', d4, 18 * 60, 120, 'lane-3', ['lane-3', 'lane-4']);
  let upcoming = null;
  if (s4) {
    upcoming = makeBooking({ date: d4, start: s4.start, duration: 120, resourceId: s4.resourceId, players: 3, addOns: { 'bowling-machine': 1 }, method: visa, createdOn: addDays(T, -1) });
  }

  // 5) Upcoming in 6 days: weekend morning with kit + promo
  const d5 = addDays(T, 6);
  const s5 = findSlot('cricket-lanes', d5, 10 * 60, 60, 'lane-1');
  if (s5) {
    makeBooking({ date: d5, start: s5.start, duration: 60, resourceId: s5.resourceId, players: 2, addOns: { kit: 1 }, promoCode: 'GSC5', method: mc, createdOn: addDays(T, -1), createdMin: 21 * 60 });
  }

  if (upcoming) {
    const { booking, resource } = upcoming;
    notify(
      `Reminder: ${resource.name} in 2 days`,
      `${dateMed(booking.date)}, ${timeRange(booking.start, booking.end)}. Arrive 10 minutes early and bring a helmet for the machine.`,
      'reminder',
      new Date(Date.now() - 2 * 3600e3).toISOString(),
      `#/booking/${booking.id}`,
      false,
    );
  }
  db.meta.set('demoUserId', userId);
  return { userId };
}
