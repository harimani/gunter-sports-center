/** Payment UI pieces: processing overlay and the 3-D Secure bank challenge. */
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { money } from '../lib/format.js';
import { lockScroll, unlockScroll } from '../lib/dom.js';
import { openModal } from './modal.js';
import { brandMark } from './components.js';
import { BRAND_LABEL } from '../services/payments.js';

/** Full-screen "processing payment" overlay with live status text. */
export function processingOverlay(text = 'Processing…') {
  const el = document.createElement('div');
  el.className = 'processing';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-live', 'assertive');
  el.innerHTML = `
    <div class="processing-card">
      <div class="processing-visual"><span class="processing-ring"></span><span class="processing-check">${icon('check', { size: 34 })}</span></div>
      <p class="processing-text">${esc(text)}</p>
      <p class="processing-sub">${icon('lock', { size: 14 })} Secure payment · please keep this window open</p>
    </div>`;
  document.body.appendChild(el);
  lockScroll();
  requestAnimationFrame(() => el.classList.add('is-open'));
  const textEl = el.querySelector('.processing-text');
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    el.classList.remove('is-open');
    setTimeout(() => {
      el.remove();
      unlockScroll();
    }, 220);
  };
  return {
    update(t) { textEl.textContent = t; },
    async success(t = 'Payment successful') {
      textEl.textContent = t;
      el.classList.add('is-success');
      await new Promise((r) => setTimeout(r, 900));
      close();
    },
    close,
  };
}

/** Simulated issuer challenge page (like Stripe's 3DS test page). Resolves true (approved) / false. */
export function threeDSChallenge({ amount, brand, last4 }) {
  return new Promise((resolve) => {
    let result = false;
    openModal({
      title: 'Verify it’s you',
      subtitle: 'Your bank requires extra verification for this payment.',
      size: 'sm',
      dismissible: true,
      className: 'is-3ds',
      body: `
        <div class="tds">
          <div class="tds-bank">
            <span class="tds-bank-logo">${icon('building', { size: 18 })}</span>
            <div><strong>Test Bank · 3-D Secure</strong><small>Simulated issuer page</small></div>
            ${String(brandMark(brand, { width: 38 }))}
          </div>
          <dl class="tds-details">
            <div><dt>Merchant</dt><dd>GUNTER SPORTS CENTER</dd></div>
            <div><dt>Amount</dt><dd>${money(amount)}</dd></div>
            <div><dt>Card</dt><dd>${esc(BRAND_LABEL[brand] || 'Card')} •••• ${esc(last4)}</dd></div>
          </dl>
          <label class="label" for="tds-code">One-time code sent to ••• ••• 0142</label>
          <input class="input input-mono tds-code" id="tds-code" inputmode="numeric" maxlength="6" value="123456" autocomplete="one-time-code">
          <p class="hint">Test mode: any 6 digits work. Choose <b>Fail</b> to simulate a failed verification.</p>
        </div>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-fail>Fail verification</button>
        <button type="button" class="btn btn-primary" data-approve autofocus>${icon('shield-check', { size: 18 })}<span>Verify & pay</span></button>`,
      onMount(root, api) {
        root.querySelector('[data-approve]').addEventListener('click', () => {
          result = true;
          api.close();
        });
        root.querySelector('[data-fail]').addEventListener('click', () => api.close());
      },
      onClose: () => resolve(result),
    });
  });
}
