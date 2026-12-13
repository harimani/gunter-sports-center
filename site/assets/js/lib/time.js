/**
 * Facility-timezone clock. All bookings are stored as facility wall time:
 *   date: 'YYYY-MM-DD', start/end: minutes since midnight.
 * "Now" is always read in the facility's timezone so the prototype behaves the same
 * wherever the visitor is.
 */
import { facility } from '../config/facility.js';

const TZ = facility.timezone;
const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function nowInFacility(at = new Date()) {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  return { date, minutes, seconds: Number(p.second), dow: dayOfWeek(date) };
}

export const today = () => nowInFacility().date;

export function toUTCDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fromUTCDate(dt) {
  return dt.toISOString().slice(0, 10);
}

export function addDays(dateStr, n) {
  const dt = toUTCDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTCDate(dt);
}

export const dayOfWeek = (dateStr) => toUTCDate(dateStr).getUTCDay();

export function diffDays(a, b) {
  return Math.round((toUTCDate(b) - toUTCDate(a)) / 86400000);
}

export function parseHM(hm) {
  const [h, m] = String(hm).split(':').map(Number);
  return h * 60 + (m || 0);
}

export function toHM(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Minutes from now (facility wall clock) until the given wall time. Negative = in the past. */
export function minutesUntil(dateStr, minutes) {
  const now = nowInFacility();
  return diffDays(now.date, dateStr) * 1440 + (minutes - now.minutes) - now.seconds / 60;
}

export function isPast(dateStr, minutes) {
  return minutesUntil(dateStr, minutes) <= 0;
}

/** Monday-first list of dates for a month grid. */
export function monthMatrix(year, month /* 0-based */) {
  const first = new Date(Date.UTC(year, month, 1));
  const startOffset = (first.getUTCDay() + 6) % 7; // Monday = 0
  const start = new Date(first);
  start.setUTCDate(first.getUTCDate() - startOffset);
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    days.push({ date: fromUTCDate(d), inMonth: d.getUTCMonth() === month });
  }
  return days;
}

/** Business days after a date (used for refund arrival estimates). */
export function addBusinessDays(dateStr, n) {
  let d = dateStr;
  let added = 0;
  while (added < n) {
    d = addDays(d, 1);
    const w = dayOfWeek(d);
    if (w !== 0 && w !== 6) added += 1;
  }
  return d;
}

export const isoNow = () => new Date().toISOString();

/** Facility wall time → ISO instant (handles DST via Intl). */
export function wallToISO(dateStr, minutes) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const seen = nowInFacility(new Date(guess));
  const [sy, sm, sd] = seen.date.split('-').map(Number);
  const seenAsUTC = Date.UTC(sy, sm - 1, sd, Math.floor(seen.minutes / 60), seen.minutes % 60);
  return new Date(guess - (seenAsUTC - guess)).toISOString();
}
