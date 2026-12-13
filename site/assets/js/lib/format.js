import { facility } from '../config/facility.js';
import { toUTCDate, today, addDays, diffDays } from './time.js';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: facility.currency });
const usdShort = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: facility.currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
});

/** Integer cents → "$45.00" */
export const money = (cents) => usd.format((cents || 0) / 100);
/** Integer cents → "$45" (drops .00) */
export const moneyShort = (cents) => usdShort.format((cents || 0) / 100);

export function signedMoney(cents) {
  if (!cents) return money(0);
  return `${cents < 0 ? '−' : '+'}${money(Math.abs(cents))}`;
}

const fmt = (opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts });
const F = {
  long: fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  med: fmt({ weekday: 'short', month: 'short', day: 'numeric' }),
  medYear: fmt({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
  short: fmt({ month: 'short', day: 'numeric' }),
  wd: fmt({ weekday: 'short' }),
  wdLong: fmt({ weekday: 'long' }),
  month: fmt({ month: 'short' }),
  monthYear: fmt({ month: 'long', year: 'numeric' }),
};

export const dateLong = (d) => F.long.format(toUTCDate(d));
export const dateMed = (d) => F.med.format(toUTCDate(d));
export const dateMedYear = (d) => F.medYear.format(toUTCDate(d));
export const dateShort = (d) => F.short.format(toUTCDate(d));
export const weekdayShort = (d) => F.wd.format(toUTCDate(d));
export const weekdayLong = (d) => F.wdLong.format(toUTCDate(d));
export const monthShort = (d) => F.month.format(toUTCDate(d));
export const monthYear = (d) => F.monthYear.format(toUTCDate(d));
export const dayNum = (d) => Number(d.slice(8, 10));

/** 'Today' | 'Tomorrow' | 'Tue, Dec 15' */
export function relDay(d) {
  const t = today();
  if (d === t) return 'Today';
  if (d === addDays(t, 1)) return 'Tomorrow';
  if (d === addDays(t, -1)) return 'Yesterday';
  return dateMed(d);
}

/** minutes since midnight → '5:00 PM' (compact → '5 PM') */
export function time12(minutes, { compact = false } = {}) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h = h24 % 12 || 12;
  if (compact && mm === 0) return `${h} ${suffix}`;
  return `${h}:${String(mm).padStart(2, '0')} ${suffix}`;
}

/** '5:00 – 7:00 PM' or '11:00 AM – 1:00 PM' */
export function timeRange(start, end) {
  const s = time12(start);
  const e = time12(end);
  const sameMeridiem = (start >= 720) === (end % 1440 >= 720) && end > start;
  return sameMeridiem ? `${s.replace(/ (AM|PM)$/, '')} – ${e}` : `${s} – ${e}`;
}

export function duration(min) {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  const label = Number.isInteger(h) ? String(h) : h.toFixed(1).replace(/\.0$/, '');
  return `${label} ${h === 1 ? 'hr' : 'hrs'}`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const dt = new Intl.DateTimeFormat('en-US', {
  timeZone: facility.timezone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const dOnly = new Intl.DateTimeFormat('en-US', { timeZone: facility.timezone, month: 'short', day: 'numeric', year: 'numeric' });

/** ISO timestamp → 'Dec 13, 2026, 1:05 AM' in facility time */
export const dateTime = (iso) => (iso ? dt.format(new Date(iso)) : '');
export const dateOnly = (iso) => (iso ? dOnly.format(new Date(iso)) : '');

export function relativeTime(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.round(diff / 86400)} d ago`;
  return dateOnly(iso);
}

/** Countdown wording for an upcoming wall time. */
export function untilLabel(dateStr) {
  const days = diffDays(today(), dateStr);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

export function initials(first = '', last = '') {
  return `${(first[0] || '').toUpperCase()}${(last[0] || '').toUpperCase()}` || 'G';
}

export function maskEmail(email = '') {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export function formatPhone(value = '') {
  const d = value.replace(/\D/g, '').replace(/^1(?=\d{10})/, '').slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}
