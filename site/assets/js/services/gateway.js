/**
 * MOCK PAYMENT GATEWAY ("GSC Pay", test mode)
 * ------------------------------------------------------------------
 * Mirrors Stripe's object model so Phase 2 can swap in Stripe with the same call sites:
 *   PaymentMethod (pm_) → PaymentIntent (pi_) → Charge (ch_) → Refund (re_) + Events (evt_)
 * Card numbers never leave this module: only brand, last4, expiry and a fingerprint are kept.
 * Behaviour is driven by Stripe-style test card numbers (see TEST_CARDS).
 */
import { db } from './db.js';
import { flags } from './flags.js';
import { uid, receiptNumber, hashString } from '../lib/id.js';
import { digits, validateCard } from '../lib/validate.js';
import { today, addBusinessDays } from '../lib/time.js';
import { cancellationPolicy } from '../config/policies.js';

export const TEST_CARDS = [
  { number: '4242 4242 4242 4242', brand: 'visa', behavior: 'success', label: 'Visa · succeeds' },
  { number: '5555 5555 5555 4444', brand: 'mastercard', behavior: 'success', label: 'Mastercard · succeeds' },
  { number: '3782 822463 10005', brand: 'amex', behavior: 'success', label: 'Amex · succeeds' },
  { number: '6011 1111 1111 1117', brand: 'discover', behavior: 'success', label: 'Discover · succeeds' },
  { number: '4000 0025 0000 3155', brand: 'visa', behavior: 'authenticate', label: 'Requires 3-D Secure' },
  { number: '4000 0000 0000 9995', brand: 'visa', behavior: 'insufficient_funds', label: 'Declined · insufficient funds' },
  { number: '4000 0000 0000 0002', brand: 'visa', behavior: 'card_declined', label: 'Declined · generic' },
  { number: '4000 0000 0000 0069', brand: 'visa', behavior: 'expired_card', label: 'Declined · expired card' },
  { number: '4000 0000 0000 0127', brand: 'visa', behavior: 'incorrect_cvc', label: 'Declined · incorrect CVC' },
  { number: '4000 0000 0000 0119', brand: 'visa', behavior: 'processing_error', label: 'Processing error' },
];

const DECLINES = {
  insufficient_funds: { code: 'card_declined', declineCode: 'insufficient_funds', message: 'Your card has insufficient funds. Try a different card.' },
  card_declined: { code: 'card_declined', declineCode: 'generic_decline', message: 'Your card was declined. Try another card or contact your bank.' },
  expired_card: { code: 'expired_card', message: 'Your card has expired. Use a different card.' },
  incorrect_cvc: { code: 'incorrect_cvc', message: 'Your card’s security code is incorrect.' },
  processing_error: { code: 'processing_error', message: 'We couldn’t process your card right now. Please try again.' },
  authentication_failed: {
    code: 'payment_intent_authentication_failure',
    message: 'Your bank couldn’t verify this payment. Try again or use another card.',
  },
};

export class GatewayError extends Error {
  constructor(details) {
    super(details.message);
    Object.assign(this, details);
    this.name = 'GatewayError';
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, flags.get('fastGateway') ? Math.min(ms, 80) : ms));
const iso = () => new Date().toISOString();

function logEvent(type, object, extra = {}) {
  db.insert('gatewayEvents', {
    id: uid('evt'),
    type,
    objectId: object.id,
    amount: object.amount ?? null,
    customer: object.customer ?? null,
    livemode: false,
    createdAt: iso(),
    ...extra,
  });
}

/** Tokenize a card. Returns a PaymentMethod without the PAN/CVC. */
export async function createPaymentMethod({ number, expiry, cvc, name, postalCode }) {
  await wait(450);
  const { errors, brand, exp } = validateCard({ number, expiry, cvc, name, postalCode });
  if (Object.keys(errors).length) {
    throw new GatewayError({ code: 'invalid_card', message: Object.values(errors)[0], fields: errors });
  }
  const d = digits(number);
  const test = TEST_CARDS.find((c) => digits(c.number) === d);
  const pm = {
    id: uid('pm'),
    object: 'payment_method',
    type: 'card',
    brand: brand.id,
    last4: d.slice(-4),
    expMonth: exp.month,
    expYear: exp.year,
    holderName: (name || '').trim(),
    postalCode: (postalCode || '').trim(),
    fingerprint: hashString(d).toString(36),
    funding: test?.label?.includes('debit') ? 'debit' : 'credit',
    behavior: test?.behavior || 'success', // gateway-side test behaviour
    createdAt: iso(),
  };
  logEvent('payment_method.created', pm);
  return pm;
}

export async function createPaymentIntent({ amount, customer, paymentMethod, description, metadata = {} }) {
  await wait(220);
  if (!Number.isInteger(amount) || amount < 50) {
    throw new GatewayError({ code: 'amount_too_small', message: 'Card payments must be at least $0.50.' });
  }
  const pi = db.insert('gatewayIntents', {
    id: uid('pi'),
    object: 'payment_intent',
    amount,
    currency: 'usd',
    customer,
    paymentMethod: { id: paymentMethod.id, brand: paymentMethod.brand, last4: paymentMethod.last4, behavior: paymentMethod.behavior },
    description,
    metadata,
    status: 'requires_confirmation',
    authenticated: false,
    createdAt: iso(),
  });
  logEvent('payment_intent.created', pi);
  return pi;
}

export async function confirmPaymentIntent(intentId, { onStatus } = {}) {
  let pi = db.get('gatewayIntents', intentId);
  if (!pi) throw new GatewayError({ code: 'resource_missing', message: 'Payment not found.' });
  onStatus?.('Contacting your bank…');
  pi = db.update('gatewayIntents', intentId, { status: 'processing' });
  await wait(1100);

  const behavior = pi.paymentMethod.behavior;
  if (behavior === 'authenticate' && !pi.authenticated) {
    pi = db.update('gatewayIntents', intentId, { status: 'requires_action', nextAction: { type: 'three_d_secure_redirect' } });
    logEvent('payment_intent.requires_action', pi);
    return pi;
  }
  if (DECLINES[behavior]) {
    const err = DECLINES[behavior];
    pi = db.update('gatewayIntents', intentId, { status: 'requires_payment_method', lastPaymentError: err });
    logEvent('payment_intent.payment_failed', pi, { failure: err.declineCode || err.code });
    throw new GatewayError({ ...err, intentId });
  }

  onStatus?.('Authorizing payment…');
  await wait(550);
  const charge = db.insert('gatewayCharges', {
    id: uid('ch'),
    object: 'charge',
    amount: pi.amount,
    amountRefunded: 0,
    paymentIntent: intentId,
    customer: pi.customer,
    receiptNumber: receiptNumber(),
    brand: pi.paymentMethod.brand,
    last4: pi.paymentMethod.last4,
    paid: true,
    captured: true,
    createdAt: iso(),
  });
  pi = db.update('gatewayIntents', intentId, { status: 'succeeded', latestCharge: charge.id });
  logEvent('charge.succeeded', charge);
  logEvent('payment_intent.succeeded', pi);
  return pi;
}

/** Result of the 3-D Secure challenge (approved by the cardholder or not). */
export async function authenticatePaymentIntent(intentId, approved, { onStatus } = {}) {
  await wait(500);
  if (!approved) {
    const err = DECLINES.authentication_failed;
    const pi = db.update('gatewayIntents', intentId, { status: 'requires_payment_method', lastPaymentError: err });
    logEvent('payment_intent.payment_failed', pi, { failure: 'authentication_failed' });
    throw new GatewayError({ ...err, intentId });
  }
  db.update('gatewayIntents', intentId, { authenticated: true, status: 'requires_confirmation' });
  return confirmPaymentIntent(intentId, { onStatus });
}

export async function refundCharge({ chargeId, amount, reason = 'requested_by_customer' }) {
  await wait(650);
  const ch = db.get('gatewayCharges', chargeId);
  if (!ch) throw new GatewayError({ code: 'resource_missing', message: 'Original charge not found.' });
  const refundable = ch.amount - ch.amountRefunded;
  if (amount > refundable) throw new GatewayError({ code: 'amount_too_large', message: 'Refund exceeds the amount paid.' });
  const [minDays] = cancellationPolicy.cardRefundBusinessDays;
  const refund = db.insert('gatewayRefunds', {
    id: uid('re'),
    object: 'refund',
    amount,
    charge: chargeId,
    paymentIntent: ch.paymentIntent,
    customer: ch.customer,
    reason,
    status: 'succeeded',
    brand: ch.brand,
    last4: ch.last4,
    expectedArrival: addBusinessDays(today(), minDays),
    createdAt: iso(),
  });
  db.update('gatewayCharges', chargeId, { amountRefunded: ch.amountRefunded + amount, refunded: ch.amountRefunded + amount >= ch.amount });
  logEvent('charge.refunded', refund, { charge: chargeId });
  return refund;
}

export const gatewayEvents = () => db.all('gatewayEvents').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const getCharge = (id) => db.get('gatewayCharges', id);
