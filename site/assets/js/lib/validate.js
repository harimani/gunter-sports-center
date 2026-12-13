/** Validation helpers shared by forms and the mock gateway. */

export const isEmail = (v = '') => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const digits = (v = '') => String(v).replace(/\D/g, '');

export function isUSPhone(v = '') {
  const d = digits(v).replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 && /^[2-9]\d{2}[2-9]\d{6}$/.test(d);
}

export const isZip = (v = '') => /^\d{5}(-\d{4})?$/.test(v.trim());

export function passwordChecks(pw = '') {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
}

/** { score 0-4, label, tone } */
export function passwordStrength(pw = '') {
  if (!pw) return { score: 0, label: 'Enter a password', tone: 'muted' };
  const c = passwordChecks(pw);
  let score = [c.upper, c.lower, c.number, c.symbol].filter(Boolean).length;
  if (!c.length) score = Math.min(score, 1);
  if (pw.length >= 12 && score >= 3) score = 4;
  else score = Math.min(score, 3);
  const map = [
    { label: 'Too weak', tone: 'danger' },
    { label: 'Weak', tone: 'danger' },
    { label: 'Fair', tone: 'warning' },
    { label: 'Good', tone: 'success' },
    { label: 'Strong', tone: 'success' },
  ];
  return { score, ...map[score] };
}

export function isStrongEnough(pw = '') {
  const c = passwordChecks(pw);
  return c.length && c.upper && c.lower && c.number;
}

/* ---------- Cards ---------- */

export const CARD_BRANDS = [
  { id: 'amex', name: 'American Express', pattern: /^3[47]/, lengths: [15], cvc: 4, gaps: [4, 10] },
  { id: 'visa', name: 'Visa', pattern: /^4/, lengths: [13, 16, 19], cvc: 3, gaps: [4, 8, 12] },
  { id: 'mastercard', name: 'Mastercard', pattern: /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, lengths: [16], cvc: 3, gaps: [4, 8, 12] },
  { id: 'discover', name: 'Discover', pattern: /^(6011|65|64[4-9]|622)/, lengths: [16, 19], cvc: 3, gaps: [4, 8, 12] },
];

export const UNKNOWN_BRAND = { id: 'unknown', name: 'Card', lengths: [16], cvc: 3, gaps: [4, 8, 12] };

export function cardBrand(number = '') {
  const d = digits(number);
  return CARD_BRANDS.find((b) => b.pattern.test(d)) || UNKNOWN_BRAND;
}

export function luhn(number = '') {
  const d = digits(number);
  if (d.length < 12) return false;
  let sum = 0;
  let dbl = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (dbl) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** '4242424242424242' → '4242 4242 4242 4242' (Amex 4-6-5) */
export function formatCardNumber(value = '') {
  const brand = cardBrand(value);
  const max = Math.max(...brand.lengths);
  const d = digits(value).slice(0, max);
  let out = '';
  for (let i = 0; i < d.length; i++) {
    if (brand.gaps.includes(i)) out += ' ';
    out += d[i];
  }
  return out;
}

export function formatExpiry(value = '') {
  let d = digits(value).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
}

/** 'MM / YY' → { month, year, valid, expired } */
export function parseExpiry(value = '') {
  const d = digits(value);
  if (d.length !== 4) return { valid: false };
  const month = Number(d.slice(0, 2));
  const year = 2000 + Number(d.slice(2));
  if (month < 1 || month > 12) return { valid: false, month, year };
  const now = new Date();
  const expired = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  return { valid: !expired, expired, month, year };
}

export function validateCard({ number, expiry, cvc, name, postalCode }) {
  const errors = {};
  const brand = cardBrand(number);
  const d = digits(number);
  if (!d) errors.number = 'Enter your card number.';
  else if (!brand.lengths.includes(d.length) || !luhn(d)) errors.number = 'Your card number is invalid.';
  const exp = parseExpiry(expiry);
  if (!digits(expiry)) errors.expiry = 'Enter the expiration date.';
  else if (exp.expired) errors.expiry = 'Your card’s expiration date is in the past.';
  else if (!exp.valid) errors.expiry = 'Your card’s expiration date is incomplete.';
  const c = digits(cvc);
  if (!c) errors.cvc = 'Enter the security code.';
  else if (c.length !== brand.cvc) errors.cvc = `Your card’s security code should be ${brand.cvc} digits.`;
  if (name !== undefined && !String(name).trim()) errors.name = 'Enter the name on the card.';
  if (postalCode !== undefined && !isZip(postalCode)) errors.postalCode = 'Enter a valid ZIP code.';
  return { errors, brand, exp };
}
