/**
 * Payments service: saved cards, GSC credit (wallet), charging and refunding.
 * Talks to the gateway; views never call the gateway directly.
 */
import { db, latency } from './db.js';
import { bus, EVT } from '../lib/bus.js';
import { uid } from '../lib/id.js';
import { today } from '../lib/time.js';
import * as gateway from './gateway.js';

export { GatewayError, TEST_CARDS } from './gateway.js';

export function listMethods(userId) {
  const user = db.get('users', userId);
  return db
    .filter('paymentMethods', (m) => m.userId === userId)
    .sort((a, b) => (a.id === user?.defaultPaymentMethodId ? -1 : b.id === user?.defaultPaymentMethodId ? 1 : b.createdAt.localeCompare(a.createdAt)));
}

export const getMethod = (id) => db.get('paymentMethods', id);

export function isExpired(m) {
  const now = new Date();
  return m.expYear < now.getFullYear() || (m.expYear === now.getFullYear() && m.expMonth < now.getMonth() + 1);
}

/** Tokenize + (optionally) save a card. Duplicate cards (same fingerprint) are merged. */
export async function addCard(userId, input, { save = true, makeDefault = false } = {}) {
  const pm = await gateway.createPaymentMethod(input);
  if (!save) return { ...pm, userId, transient: true };
  const existing = db.find('paymentMethods', (m) => m.userId === userId && m.fingerprint === pm.fingerprint);
  let record;
  if (existing) {
    record = {
      ...db.update('paymentMethods', existing.id, { expMonth: pm.expMonth, expYear: pm.expYear, holderName: pm.holderName, postalCode: pm.postalCode }),
      duplicate: true,
    };
  } else {
    record = db.insert('paymentMethods', { ...pm, userId });
  }
  const user = db.get('users', userId);
  if (makeDefault || !user.defaultPaymentMethodId) {
    db.update('users', userId, { defaultPaymentMethodId: record.id });
    bus.emit(EVT.AUTH, null);
  }
  return record;
}

export async function setDefaultMethod(userId, methodId) {
  await latency(200, 400);
  db.update('users', userId, { defaultPaymentMethodId: methodId });
  bus.emit(EVT.AUTH, null);
}

export async function removeMethod(userId, methodId) {
  await latency(300, 500);
  db.remove('paymentMethods', methodId);
  const user = db.get('users', userId);
  if (user.defaultPaymentMethodId === methodId) {
    const next = listMethods(userId)[0];
    db.update('users', userId, { defaultPaymentMethodId: next?.id || null });
  }
  bus.emit(EVT.AUTH, null);
}

/* ---------------- GSC credit (wallet) ---------------- */

export const walletLedger = (userId) =>
  db.filter('walletLedger', (w) => w.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const walletBalance = (userId) => db.filter('walletLedger', (w) => w.userId === userId).reduce((sum, w) => sum + w.amount, 0);

function ledger(userId, amount, reason, bookingId, createdAt) {
  return db.insert('walletLedger', { id: uid('wl'), userId, amount, reason, bookingId, createdAt: createdAt || new Date().toISOString() });
}

/* ---------------- Transactions (billing history) ---------------- */

export const transactions = (userId) =>
  db.filter('transactions', (t) => t.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function recordTransaction(tx) {
  return db.insert('transactions', { id: uid('txn'), createdAt: new Date().toISOString(), currency: 'usd', ...tx });
}

/** Display status for a transaction (card refunds are "in transit" until their arrival date). */
export function txStatus(tx) {
  if (tx.status === 'failed') return { key: 'failed', label: 'Failed' };
  if (tx.kind === 'refund' && tx.method?.type === 'card' && tx.expectedAt && tx.expectedAt > today()) {
    return { key: 'pending', label: 'In transit' };
  }
  return { key: 'succeeded', label: tx.kind === 'refund' ? 'Refunded' : 'Paid' };
}

/**
 * Charge a booking: GSC credit first (if chosen), the rest on a card via the gateway.
 * onStatus(text) updates the processing UI; onAction(intent) must resolve true/false for 3-D Secure.
 */
export async function pay({ user, amount, method, useCredit, description, metadata, onStatus, onAction }) {
  const balance = walletBalance(user.id);
  let creditAmount = useCredit ? Math.min(balance, amount) : 0;
  let cardAmount = amount - creditAmount;
  // Card networks have a minimum; fold tiny remainders into credit when possible.
  if (cardAmount > 0 && cardAmount < 50 && balance >= amount) {
    creditAmount = amount;
    cardAmount = 0;
  }
  let intent = null;
  let charge = null;
  if (cardAmount > 0) {
    if (!method) throw new gateway.GatewayError({ code: 'missing_payment_method', message: 'Choose a card to pay the remaining balance.' });
    intent = await gateway.createPaymentIntent({ amount: cardAmount, customer: user.id, paymentMethod: method, description, metadata });
    intent = await gateway.confirmPaymentIntent(intent.id, { onStatus });
    if (intent.status === 'requires_action') {
      onStatus?.('Waiting for your bank to verify…');
      const approved = await onAction(intent);
      onStatus?.('Finishing verification…');
      intent = await gateway.authenticatePaymentIntent(intent.id, approved, { onStatus });
    }
    charge = gateway.getCharge(intent.latestCharge);
  }
  return { intent, charge, method, cardAmount, creditAmount };
}

/** Record the money movements of a successful booking payment. */
export function recordBookingPayment({ user, booking, payment, description }) {
  const createdAt = booking.createdAt;
  if (payment.cardAmount > 0) {
    recordTransaction({
      userId: user.id,
      bookingId: booking.id,
      kind: 'charge',
      amount: payment.cardAmount,
      method: { type: 'card', brand: payment.method.brand, last4: payment.method.last4 },
      gatewayRef: payment.charge.id,
      receiptNumber: payment.charge.receiptNumber,
      status: 'succeeded',
      description,
      createdAt,
    });
  }
  if (payment.creditAmount > 0) {
    ledger(user.id, -payment.creditAmount, `Applied to ${booking.code}`, booking.id, createdAt);
    recordTransaction({
      userId: user.id,
      bookingId: booking.id,
      kind: 'credit_spend',
      amount: payment.creditAmount,
      method: { type: 'credit' },
      status: 'succeeded',
      description,
      createdAt,
    });
  }
  bus.emit(EVT.DATA, { name: 'payments' });
}

/**
 * Refund (part of) a booking.
 * destination 'original': split back to credit/card in proportion to how it was paid.
 * destination 'credit'  : everything as instant GSC credit.
 */
export async function refundBooking(booking, amount, destination, { reason = 'requested_by_customer', description } = {}) {
  const paidCard = booking.payment.cardAmount || 0;
  const paidCredit = booking.payment.creditAmount || 0;
  const paid = paidCard + paidCredit || 1;
  let toCredit = destination === 'credit' ? amount : Math.round((amount * paidCredit) / paid);
  let toCard = amount - toCredit;
  if (toCard > paidCard) {
    toCredit += toCard - paidCard;
    toCard = paidCard;
  }
  const out = { toCard, toCredit, refundIds: [], expectedAt: null };
  if (toCard > 0) {
    const re = await gateway.refundCharge({ chargeId: booking.payment.chargeId, amount: toCard, reason });
    out.refundIds.push(re.id);
    out.expectedAt = re.expectedArrival;
    recordTransaction({
      userId: booking.userId,
      bookingId: booking.id,
      kind: 'refund',
      amount: toCard,
      method: { type: 'card', brand: booking.payment.brand, last4: booking.payment.last4 },
      gatewayRef: re.id,
      status: 'succeeded',
      expectedAt: re.expectedArrival,
      description,
    });
  }
  if (toCredit > 0) {
    const entry = ledger(booking.userId, toCredit, `Refund for ${booking.code}`, booking.id);
    out.refundIds.push(entry.id);
    recordTransaction({
      userId: booking.userId,
      bookingId: booking.id,
      kind: 'refund',
      amount: toCredit,
      method: { type: 'credit' },
      gatewayRef: entry.id,
      status: 'succeeded',
      description,
    });
  }
  bus.emit(EVT.DATA, { name: 'payments' });
  return out;
}

/** Goodwill / promotional credit (Prototype tools). */
export function grantCredit(userId, amount, reason) {
  ledger(userId, amount, reason, null);
  recordTransaction({ userId, kind: 'credit', amount, method: { type: 'credit' }, status: 'succeeded', description: reason });
  bus.emit(EVT.DATA, { name: 'payments' });
}

export const BRAND_LABEL = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', discover: 'Discover', unknown: 'Card' };
export const methodLabel = (m) => (m?.type === 'credit' ? 'GSC credit' : `${BRAND_LABEL[m?.brand] || 'Card'} •••• ${m?.last4}`);
