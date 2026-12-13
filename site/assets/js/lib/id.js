/** IDs, human-friendly codes, deterministic randomness and hashing. */

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function randomString(length, alphabet) {
  const bytes = new Uint8Array(length);
  (globalThis.crypto || window.crypto).getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

/** Stripe-like ids: uid('pm') → 'pm_3Qx9…' */
export const uid = (prefix) => `${prefix}_${randomString(prefix.length > 3 ? 14 : 18, B62)}`;

/** Booking reference shown to players, e.g. GSC-7K2M9Q */
export const bookingCode = () => `GSC-${randomString(6, ALPHA)}`;

export const receiptNumber = () => `GSC-R-${randomString(4, ALPHA)}-${randomString(4, ALPHA)}`;

/** cyrb53: fast, well-distributed 53-bit string hash */
export function hashString(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** mulberry32 PRNG: seededRandom(123)() → 0..1, deterministic */
export function seededRandom(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashString(String(seed)) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSalt = () => randomString(16, B62);

/**
 * Password hashing for the prototype (never store plain text, even in a demo).
 * Uses WebCrypto PBKDF2 when available (secure contexts), otherwise an iterated cyrb53.
 * Production: hashing happens server-side (argon2/bcrypt).
 */
export async function hashPassword(password, salt) {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    try {
      const enc = new TextEncoder();
      const key = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 60000 },
        key,
        256,
      );
      return `pbkdf2$${Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    } catch { /* fall through */ }
  }
  let h = `${salt}:${password}`;
  for (let i = 0; i < 2000; i++) h = hashString(h, i).toString(36);
  return `cyrb$${h}`;
}
