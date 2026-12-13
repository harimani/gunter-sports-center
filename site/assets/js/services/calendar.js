/** Calendar exports for a booking: .ics file and Google Calendar link. */
import { facility, fullAddress } from '../config/facility.js';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (date, minutes) => `${date.replace(/-/g, '')}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;
const escapeText = (s = '') => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

const VTIMEZONE_CHICAGO = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Chicago',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0600',
  'TZOFFSETTO:-0500',
  'TZNAME:CDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0600',
  'TZNAME:CST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export function bookingICS(b) {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const details = `Booking ${b.code}\n${b.resource.name} (${b.type.shortName}) · ${b.players} player(s)\nManage: ${location.origin}${location.pathname}#/booking/${b.id}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gunter Sports Center//Bookings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...VTIMEZONE_CHICAGO,
    'BEGIN:VEVENT',
    `UID:${b.id}@guntersportscenter`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=${facility.timezone}:${stamp(b.date, b.start)}`,
    `DTEND;TZID=${facility.timezone}:${stamp(b.date, b.end)}`,
    `SUMMARY:${escapeText(`${b.resource.name} · ${facility.name}`)}`,
    `LOCATION:${escapeText(fullAddress())}`,
    `DESCRIPTION:${escapeText(details)}`,
    `GEO:${facility.geo.lat};${facility.geo.lng}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Your GSC session starts in 2 hours',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function googleCalendarUrl(b) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${b.resource.name} · ${facility.name}`,
    dates: `${stamp(b.date, b.start)}/${stamp(b.date, b.end)}`,
    ctz: facility.timezone,
    location: fullAddress(),
    details: `Booking ${b.code} · ${b.players} player(s)`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
