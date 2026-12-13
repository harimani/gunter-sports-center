/**
 * Bookings service: checkout orchestration, status, cancellation & refunds.
 */
import { db, latency } from './db.js';
import { getType, getResource } from '../config/catalog.js';
import { cancellationPolicy } from '../config/policies.js';
import { uid, bookingCode } from '../lib/id.js';
import { minutesUntil, addDays, toHM } from '../lib/time.js';
import { dateMed, timeRange, money, duration as fmtDuration } from '../lib/format.js';
import { bus, EVT } from '../lib/bus.js';
import { quote } from './pricing.js';
import { isSlotAvailable, isBookable } from './availability.js';
import * as payments from './payments.js';
import { hasCurrentWaiver, signWaiver } from './auth.js';
import { notify } from './notifications.js';

export class BookingError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

/* ---------------- Reading ---------------- */

export function bookingStatus(b) {
  if (b.status === 'cancelled') return b.cancellation?.by === 'facility' ? 'cancelled-facility' : 'cancelled';
  if (minutesUntil(b.date, b.end) <= 0) return 'completed';
  if (minutesUntil(b.date, b.start) <= 0) return 'in-progress';
  return 'upcoming';
}

export const STATUS_META = {
  upcoming: { label: 'Confirmed', tone: 'success' },
  'in-progress': { label: 'In progress', tone: 'info' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  'cancelled-facility': { label: 'Cancelled by GSC', tone: 'warning' },
};

export function decorate(b) {
  if (!b) return null;
  const type = getType(b.typeId);
  const resource = getResource(type, b.resourceId);
  const statusKey = bookingStatus(b);
  return { ...b, type, resource, statusKey, statusMeta: STATUS_META[statusKey], title: `${resource?.name || ''} · ${type?.shortName || ''}` };
}

export const getBooking = (id) => decorate(db.get('bookings', id));

export function listBookings(userId) {
  return db
    .filter('bookings', (b) => b.userId === userId)
    .map(decorate)
    .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date.localeCompare(b.date)));
}

export function groupBookings(userId) {
  const all = listBookings(userId);
  return {
    upcoming: all.filter((b) => b.statusKey === 'upcoming' || b.statusKey === 'in-progress'),
    past: all.filter((b) => b.statusKey === 'completed').reverse(),
    cancelled: all.filter((b) => b.statusKey.startsWith('cancelled')).sort((a, b) => (b.cancellation?.at || '').localeCompare(a.cancellation?.at || '')),
  };
}

export const describeSlot = (b) => `${dateMed(b.date)} · ${timeRange(b.start, b.end)}`;

/* ---------------- Policy ---------------- */

export function policyTierFor(hoursBefore) {
  return cancellationPolicy.tiers.find((t) => hoursBefore >= t.minHours) || cancellationPolicy.tiers[cancellationPolicy.tiers.length - 1];
}

/** When does the free-cancellation window close? */
export function freeCancelDeadline(b) {
  const full = cancellationPolicy.tiers[0];
  const totalMin = b.start - full.minHours * 60;
  const dayShift = Math.floor(totalMin / 1440);
  const minutes = ((totalMin % 1440) + 1440) % 1440;
  return { date: addDays(b.date, dayShift), minutes, passed: minutesUntil(addDays(b.date, dayShift), minutes) <= 0 };
}

export function cancelPreview(booking) {
  const b = booking.statusKey ? booking : decorate(booking);
  if (b.statusKey !== 'upcoming') {
    const reason = b.statusKey.startsWith('cancelled')
      ? 'This booking is already cancelled.'
      : b.statusKey === 'in-progress'
        ? 'This session has already started.'
        : 'This session has already ended.';
    return { allowed: false, reason };
  }
  const hoursBefore = minutesUntil(b.date, b.start) / 60;
  const tier = policyTierFor(hoursBefore);
  const paid = b.price.total;
  const feeKept = cancellationPolicy.feeRefundable ? 0 : b.price.fee;
  const refund = Math.round(((paid - feeKept) * tier.percent) / 100);
  const idx = cancellationPolicy.tiers.indexOf(tier);
  const next = cancellationPolicy.tiers[idx + 1];
  return {
    allowed: true,
    hoursBefore,
    tier,
    percent: tier.percent,
    paid,
    feeKept,
    refund,
    retained: paid - refund,
    nextTier: next ? { ...next, inHours: hoursBefore - tier.minHours } : null,
    paidWithCredit: b.payment.creditAmount || 0,
    paidWithCard: b.payment.cardAmount || 0,
  };
}

/* ---------------- Checkout ---------------- */

/**
 * Validate → (sign waiver) → quote → tokenize card → charge → persist booking → notify.
 * Callbacks: onStatus(text), onAction(intent) → Promise<boolean> for 3-D Secure.
 */
export async function checkout({ user, draft, players, notes = '', promoCode = '', methodId, newCard, saveCard = true, useCredit = false, acceptWaiver, onStatus, onAction }) {
  const type = getType(draft.typeId);
  const resource = getResource(type, draft.resourceId);
  if (!type || !resource || !isBookable(type)) throw new BookingError('This facility isn’t open for online booking yet.', 'not_bookable');

  onStatus?.('Checking the lane is still free…');
  await latency(300, 500);
  if (!isSlotAvailable(draft, { userId: user.id })) {
    throw new BookingError(`Sorry, ${resource.name} at that time was just booked by someone else. Please pick another slot.`, 'slot_taken');
  }
  if (!hasCurrentWaiver(user)) {
    if (!acceptWaiver) throw new BookingError('Please accept the facility waiver to continue.', 'waiver');
    await signWaiver(user.id);
  }

  const q = quote({ ...draft, promoCode, userId: user.id });
  if (promoCode && q.promoError) throw new BookingError(q.promoError, 'promo');

  let method = null;
  const creditBalance = payments.walletBalance(user.id);
  const needsCard = q.total - (useCredit ? Math.min(creditBalance, q.total) : 0) > 0;
  if (needsCard) {
    if (newCard) {
      onStatus?.('Securing your card…');
      method = await payments.addCard(user.id, newCard, { save: saveCard });
    } else {
      method = payments.getMethod(methodId);
      if (!method || method.userId !== user.id) throw new BookingError('Choose a payment method.', 'payment_method');
      if (payments.isExpired(method)) throw new BookingError('That card has expired. Choose another card.', 'payment_method');
    }
  }

  const description = `${resource.name} · ${dateMed(draft.date)} · ${timeRange(draft.start, draft.start + draft.duration)}`;
  const payment = await payments.pay({
    user,
    amount: q.total,
    method,
    useCredit,
    description,
    metadata: { typeId: type.id, resourceId: resource.id, date: draft.date, start: toHM(draft.start) },
    onStatus,
    onAction,
  });

  onStatus?.('Confirming your booking…');
  const now = new Date().toISOString();
  const booking = db.insert('bookings', {
    id: uid('bk'),
    code: bookingCode(),
    userId: user.id,
    typeId: type.id,
    resourceId: resource.id,
    date: draft.date,
    start: draft.start,
    end: draft.start + draft.duration,
    durationMin: draft.duration,
    players: players || draft.players || 1,
    addOns: q.addOns,
    notes: notes.trim(),
    price: {
      lines: q.lines,
      subtotal: q.subtotal,
      discount: q.discount,
      promoCode: q.promo?.code || null,
      tax: q.tax,
      fee: q.fee,
      total: q.total,
    },
    payment: {
      intentId: payment.intent?.id || null,
      chargeId: payment.charge?.id || null,
      receiptNumber: payment.charge?.receiptNumber || null,
      methodId: method && !method.transient ? method.id : null,
      brand: method?.brand || null,
      last4: method?.last4 || null,
      cardAmount: payment.cardAmount,
      creditAmount: payment.creditAmount,
      paidAt: now,
    },
    status: 'confirmed',
    source: 'web',
    createdAt: now,
  });
  payments.recordBookingPayment({ user, booking, payment, description });
  notify(user.id, {
    kind: 'booking',
    title: `Booking confirmed · ${resource.name}`,
    body: `${dateMed(booking.date)}, ${timeRange(booking.start, booking.end)}. Total ${money(q.total)}. Confirmation sent to ${user.email}.`,
    link: `#/booking/${booking.id}`,
  });
  bus.emit(EVT.DATA, { name: 'bookings', op: 'insert', record: booking });
  return decorate(booking);
}

/* ---------------- Cancellation ---------------- */

export async function cancelBooking(bookingId, { userId, destination = 'original', reason = '' }) {
  await latency(400, 700);
  const b = getBooking(bookingId);
  if (!b || b.userId !== userId) throw new BookingError('Booking not found.', 'not_found');
  const preview = cancelPreview(b);
  if (!preview.allowed) throw new BookingError(preview.reason, 'not_allowed');

  const description = `Refund · ${b.resource.name} · ${describeSlot(b)}`;
  const refund = preview.refund > 0
    ? await payments.refundBooking(b, preview.refund, destination, { reason: 'requested_by_customer', description })
    : { toCard: 0, toCredit: 0, refundIds: [] };

  const updated = db.update('bookings', b.id, {
    status: 'cancelled',
    cancellation: {
      at: new Date().toISOString(),
      by: 'customer',
      reason,
      hoursBefore: Math.round(preview.hoursBefore * 10) / 10,
      percent: preview.percent,
      refundAmount: preview.refund,
      feeKept: preview.refund > 0 ? preview.feeKept : 0,
      destination: preview.refund > 0 ? destination : null,
      ...refund,
    },
  });
  const where = refund.toCard && refund.toCredit
    ? `${money(refund.toCard)} to your card and ${money(refund.toCredit)} as GSC credit`
    : refund.toCard
      ? `${money(refund.toCard)} to ${payments.BRAND_LABEL[b.payment.brand] || 'your card'} •••• ${b.payment.last4} (5–10 business days)`
      : refund.toCredit
        ? `${money(refund.toCredit)} as GSC credit, available now`
        : 'no refund under the cancellation policy';
  notify(userId, {
    kind: 'cancel',
    title: `Booking cancelled · ${b.resource.name}`,
    body: `${describeSlot(b)} was cancelled. Refund: ${where}.`,
    link: `#/booking/${b.id}`,
  });
  bus.emit(EVT.DATA, { name: 'bookings', op: 'update', record: updated });
  return decorate(updated);
}

/** GSC-initiated cancellation (rain-out, maintenance): 100% refund including the booking fee. */
export async function facilityCancel(bookingId, { reason = 'Lanes closed due to rain', destination = 'original' } = {}) {
  await latency(300, 600);
  const b = getBooking(bookingId);
  if (!b || b.status !== 'confirmed') throw new BookingError('Only confirmed bookings can be cancelled.', 'not_allowed');
  const amount = Math.round((b.price.total * cancellationPolicy.facilityCancelPercent) / 100);
  const description = `Rain-out refund · ${b.resource.name} · ${describeSlot(b)}`;
  const refund = await payments.refundBooking(b, amount, destination, { reason: 'facility_closure', description });
  const updated = db.update('bookings', b.id, {
    status: 'cancelled',
    cancellation: {
      at: new Date().toISOString(),
      by: 'facility',
      reason,
      hoursBefore: Math.round((minutesUntil(b.date, b.start) / 60) * 10) / 10,
      percent: 100,
      refundAmount: amount,
      feeKept: 0,
      destination,
      ...refund,
    },
  });
  notify(b.userId, {
    kind: 'weather',
    title: `Rained out: ${b.resource.name} cancelled`,
    body: `${reason}. We cancelled ${describeSlot(b)} and refunded ${money(amount)} in full, booking fee included.`,
    link: `#/booking/${b.id}`,
  });
  bus.emit(EVT.DATA, { name: 'bookings', op: 'update', record: updated });
  return decorate(updated);
}

/** Pre-fill the booking page to book the same thing again. */
export function rebookParams(b) {
  const addOns = Object.fromEntries((b.addOns || []).map((a) => [a.id, a.qty]));
  return { type: b.typeId, duration: b.durationMin, players: b.players, addOns, resource: b.resourceId };
}

export const summaryLine = (b) => `${b.resource.name} · ${fmtDuration(b.durationMin)} · ${b.players} player${b.players === 1 ? '' : 's'}`;
