/**
 * Availability engine (resource-type agnostic).
 * Combines opening hours, closures, booking window, lead time, real bookings and, for the prototype,
 * deterministic simulated bookings by other players so the grid looks lived-in.
 */
import { facility } from '../config/facility.js';
import { catalog, getType } from '../config/catalog.js';
import { flags } from './flags.js';
import { db } from './db.js';
import { nowInFacility, dayOfWeek, parseHM, addDays, diffDays, today } from '../lib/time.js';
import { seededRandom } from '../lib/id.js';
import { bandAt, rentalFor } from './pricing.js';

export const isBookable = (type) => Boolean(type) && (type.status === 'active' || Boolean(flags.get('previewComingSoon')));
export const bookableTypes = () => catalog.types.filter(isBookable);
export const closureOn = (date) => facility.closures.find((c) => c.date === date) || null;

export function hoursFor(type, date) {
  if (closureOn(date)) return null;
  const table = type.hours || facility.hours;
  const h = table[dayOfWeek(date)];
  return h ? { open: parseHM(h.open), close: parseHM(h.close) } : null;
}

export function bookingWindow() {
  const first = today();
  return { first, last: addDays(first, facility.bookingRules.horizonDays - 1) };
}

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

/** Deterministic "other players" bookings for a resource/day (prototype only). */
function simulatedBlocks(type, resource, date, hours) {
  if (!type.demand) return [];
  const rng = seededRandom(`${type.id}|${resource.id}|${date}`);
  const step = type.booking.stepMinutes;
  const daysOut = diffDays(today(), date);
  const decay = daysOut > 14 ? 0.5 : daysOut > 6 ? 0.78 : 1;
  const blocks = [];
  let t = hours.open;
  while (t + step <= hours.close) {
    const p = (bandAt(type, date, t) ? type.demand.peak : type.demand.base) * decay;
    if (rng() < p) {
      const options = type.booking.durations.filter((d) => t + d <= hours.close);
      const len = options.length ? options[Math.floor(rng() * Math.min(2, options.length))] : step;
      blocks.push({ start: t, end: t + len, source: 'booked' });
      t += len;
    } else {
      t += step;
    }
  }
  return blocks;
}

function busyBlocks(type, resource, date, hours, { userId, excludeBookingId } = {}) {
  const real = db
    .filter('bookings', (b) => b.typeId === type.id && b.resourceId === resource.id && b.date === date && b.status === 'confirmed' && b.id !== excludeBookingId)
    .map((b) => ({ start: b.start, end: b.end, source: userId && b.userId === userId ? 'mine' : 'booked', bookingId: b.id }));
  const simulated = hours ? simulatedBlocks(type, resource, date, hours).filter((s) => !real.some((r) => overlaps(s.start, s.end, r.start, r.end))) : [];
  return [...real, ...simulated];
}

/**
 * Availability grid for one type & day.
 * Cell states: available | short (free but not long enough for the duration) | booked | mine | past
 */
export function getDay(typeId, date, { duration, userId, excludeBookingId } = {}) {
  const type = getType(typeId);
  const dur = duration || type.booking.defaultDuration;
  const step = type.booking.stepMinutes;
  const win = bookingWindow();
  const closure = closureOn(date);
  const hours = hoursFor(type, date);
  const outOfWindow = date < win.first || date > win.last;
  const day = { type, date, duration: dur, step, closure, hours, outOfWindow, times: [], resources: [], openCount: 0, closed: false };
  if (!hours || outOfWindow) {
    day.closed = true;
    return day;
  }
  const now = nowInFacility();
  const earliest = date === now.date ? now.minutes + facility.bookingRules.leadMinutes : date < now.date ? Infinity : -Infinity;
  for (let t = hours.open; t + step <= hours.close; t += step) day.times.push(t);

  for (const resource of type.resources) {
    const busy = busyBlocks(type, resource, date, hours, { userId, excludeBookingId });
    const cells = day.times.map((t) => {
      const hit = busy.find((b) => overlaps(t, t + step, b.start, b.end));
      if (hit?.source === 'mine') return { start: t, state: 'mine', bookingId: hit.bookingId };
      if (t < earliest) return { start: t, state: 'past' };
      if (hit) return { start: t, state: 'booked' };
      const end = t + dur;
      const fits = end <= hours.close && !busy.some((b) => overlaps(t, end, b.start, b.end));
      if (!fits) return { start: t, state: 'short' };
      const band = bandAt(type, date, t);
      day.openCount += 1;
      return {
        start: t,
        end,
        state: 'available',
        price: rentalFor(type, date, t, dur).total,
        peak: Boolean(band),
        bandLabel: band?.label || type.pricing.baseLabel,
      };
    });
    day.resources.push({ resource, cells });
  }
  day.closed = day.times.length === 0;
  day.allPast = day.resources.every((r) => r.cells.every((c) => c.state === 'past' || c.state === 'mine'));
  return day;
}

export function isSlotAvailable({ typeId, resourceId, date, start, duration }, opts = {}) {
  const day = getDay(typeId, date, { duration, ...opts });
  const cell = day.resources.find((r) => r.resource.id === resourceId)?.cells.find((c) => c.start === start);
  return cell?.state === 'available';
}

/** Per-date open-slot counts for the date strip. */
export function dateSummaries(typeId, dates, { duration, userId } = {}) {
  return dates.map((date) => {
    const day = getDay(typeId, date, { duration, userId });
    return { date, closed: day.closed, closure: day.closure, outOfWindow: day.outOfWindow, openCount: day.openCount };
  });
}

/** First open slot from now (any resource) for "Next available" widgets. */
export function nextAvailable(typeId, { duration, userId, days = 7 } = {}) {
  const start = today();
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const day = getDay(typeId, date, { duration, userId });
    if (day.closed) continue;
    for (const t of day.times) {
      for (const r of day.resources) {
        const cell = r.cells.find((c) => c.start === t);
        if (cell?.state === 'available') return { date, start: t, resource: r.resource, price: cell.price, type: day.type };
      }
    }
  }
  return null;
}
