/**
 * Pricing engine: rate bands (peak/off-peak), add-ons, promo codes, tax and fees.
 * Pure functions over config, so the same quote can be computed on a server later.
 */
import { getType, getResource } from '../config/catalog.js';
import { billing, promoCodes } from '../config/policies.js';
import { dayOfWeek, parseHM, today } from '../lib/time.js';
import { duration as fmtDuration, moneyShort, timeRange } from '../lib/format.js';
import { db } from './db.js';

export function bandAt(type, date, minute) {
  const dow = dayOfWeek(date);
  return type.pricing.bands.find((b) => b.days.includes(dow) && minute >= parseHM(b.from) && minute < parseHM(b.to)) || null;
}

export const rateAt = (type, date, minute) => bandAt(type, date, minute)?.rate ?? type.pricing.baseRate;

/** Split a session into consecutive rate segments. */
export function rentalFor(type, date, start, minutes) {
  const step = type.booking.stepMinutes;
  const segments = [];
  for (let t = start; t < start + minutes; t += step) {
    const band = bandAt(type, date, t);
    const rate = band?.rate ?? type.pricing.baseRate;
    const label = band?.label ?? type.pricing.baseLabel;
    const last = segments[segments.length - 1];
    if (last && last.rate === rate && last.label === label) last.end = t + step;
    else segments.push({ label, rate, start: t, end: t + step });
  }
  for (const s of segments) {
    s.minutes = s.end - s.start;
    s.amount = Math.round((s.rate * s.minutes) / 60);
  }
  return { segments, total: segments.reduce((sum, s) => sum + s.amount, 0) };
}

export const addOnApplies = (addOn, resourceId) => !addOn.resources || addOn.resources.includes(resourceId);

export function addOnAmount(addOn, qty, minutes) {
  if (!qty) return 0;
  return addOn.per === 'hour' ? Math.round((addOn.price * qty * minutes) / 60) : addOn.price * qty;
}

export function addOnPriceLabel(addOn) {
  return `${moneyShort(addOn.price)}${addOn.per === 'hour' ? '/hr' : addOn.unitLabel ? `/${addOn.unitLabel}` : ''}`;
}

export const findPromo = (code = '') => promoCodes.find((p) => p.code === code.trim().toUpperCase()) || null;

export function validatePromo(code, { subtotal, userId }) {
  const promo = findPromo(code);
  if (!promo) return { ok: false, error: 'That promo code isn’t valid.' };
  if (promo.expires && today() > promo.expires) return { ok: false, error: 'This promo code has expired.' };
  if (promo.minSubtotal && subtotal < promo.minSubtotal) {
    return { ok: false, error: `Spend ${moneyShort(promo.minSubtotal)} or more to use ${promo.code}.` };
  }
  if (promo.firstBookingOnly) {
    if (!userId) return { ok: false, error: 'Log in to use this code.' };
    const prior = db.filter('bookings', (b) => b.userId === userId).length;
    if (prior > 0) return { ok: false, error: `${promo.code} is for first-time bookings only.` };
  }
  let discount = promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : promo.value;
  if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { ok: true, promo, discount };
}

/**
 * Full price breakdown for a selection.
 * selection: { typeId, resourceId, date, start, duration, addOns: { [id]: qty }, promoCode, userId }
 */
export function quote({ typeId, resourceId, date, start, duration, addOns = {}, promoCode = '', userId = null }) {
  const type = getType(typeId);
  const resource = getResource(type, resourceId);
  const rental = rentalFor(type, date, start, duration);

  const lines = rental.segments.map((s) => ({
    kind: 'rental',
    label: rental.segments.length > 1 ? `${resource.name} · ${s.label} (${timeRange(s.start, s.end)})` : `${resource.name} · ${s.label}`,
    detail: `${fmtDuration(s.minutes)} × ${moneyShort(s.rate)}/hr`,
    amount: s.amount,
  }));

  let addOnsTotal = 0;
  const appliedAddOns = [];
  for (const addOn of type.addOns) {
    const qty = Math.min(Number(addOns[addOn.id] || 0), addOn.maxQty || 1);
    if (!qty || !addOnApplies(addOn, resourceId)) continue;
    const amount = addOnAmount(addOn, qty, duration);
    addOnsTotal += amount;
    appliedAddOns.push({ id: addOn.id, qty, amount });
    lines.push({
      kind: 'addon',
      id: addOn.id,
      label: `${addOn.name}${qty > 1 ? ` × ${qty}` : ''}`,
      detail: addOn.per === 'hour' ? `${fmtDuration(duration)} × ${moneyShort(addOn.price)}/hr` : `${qty} × ${addOnPriceLabel(addOn)}`,
      amount,
    });
  }

  const subtotal = rental.total + addOnsTotal;
  let discount = 0;
  let promo = null;
  let promoError = null;
  if (promoCode) {
    const v = validatePromo(promoCode, { subtotal, userId });
    if (v.ok) {
      discount = v.discount;
      promo = { code: v.promo.code, description: v.promo.description };
    } else {
      promoError = v.error;
    }
  }
  const taxable = subtotal - discount;
  const tax = Math.round(taxable * billing.taxRate);
  const fee = billing.bookingFee.amount;
  return {
    typeId,
    resourceId,
    date,
    start,
    end: start + duration,
    duration,
    lines,
    addOns: appliedAddOns,
    rental: rental.total,
    peakMinutes: rental.segments.filter((s) => s.rate > type.pricing.baseRate).reduce((m, s) => m + s.minutes, 0),
    addOnsTotal,
    subtotal,
    discount,
    promo,
    promoError,
    taxable,
    tax,
    fee,
    total: taxable + tax + fee,
  };
}

/** Lowest hourly price for marketing copy ("from $35/hr"). */
export function fromRate(typeId) {
  const type = getType(typeId);
  return Math.min(type.pricing.baseRate, ...type.pricing.bands.map((b) => b.rate));
}
