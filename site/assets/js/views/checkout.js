/** CHECKOUT: auth gate → details → waiver → payment (credit / saved card / new card) → gateway. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, qsa, setBusy } from '../lib/dom.js';
import { bus, EVT } from '../lib/bus.js';
import { getType, getResource } from '../config/catalog.js';
import { facility } from '../config/facility.js';
import { money, dateLong, dateMed, timeRange, time12, duration as fmtDuration, dateOnly } from '../lib/format.js';
import { getDraft, clearDraft, holdRemainingMs, renewHold } from '../services/drafts.js';
import { currentUser, hasCurrentWaiver, fullName } from '../services/auth.js';
import { quote } from '../services/pricing.js';
import { isSlotAvailable } from '../services/availability.js';
import { checkout, BookingError, freeCancelDeadline } from '../services/bookings.js';
import { listMethods, walletBalance, isExpired, BRAND_LABEL, GatewayError } from '../services/payments.js';
import { pageHero, priceRows, brandMark, emptyState, badge } from '../ui/components.js';
import { cardFormHTML, mountCardForm } from '../ui/card-form.js';
import { processingOverlay, threeDSChallenge } from '../ui/payment-ui.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { navigate, buildHash } from '../lib/router.js';
import { loginFormHTML, signupFormHTML, bindLoginForm, bindSignupForm, showWaiver } from './auth.js';
import { dateBadge } from '../ui/booking-ui.js';

const stepper = html`<ol class="stepper" aria-label="Booking steps">
  <li class="is-done"><span>${icon('check', { size: 14 })}</span>Choose a slot</li>
  <li class="is-current"><span>2</span>Details & payment</li>
  <li><span>3</span>Confirmed</li>
</ol>`;

export const checkoutView = {
  title: 'Checkout',
  render() {
    const draft = getDraft();
    const hero = pageHero({ compact: true, crumbs: [{ href: '#/', label: 'Home' }, { href: '#/book', label: 'Book' }, { label: 'Checkout' }], title: 'Checkout' });
    if (!draft) {
      return html`${hero}<section class="container section">${emptyState({
        iconName: 'calendar-plus',
        title: 'No slot selected yet',
        text: 'Pick a lane and time first. We’ll hold it for you while you check out.',
        action: html`<a class="btn btn-primary" href="#/book">Choose a slot</a>`,
      })}</section>`;
    }
    return html`${hero}
      <div class="container">${stepper}</div>
      <section class="container checkout-layout" data-checkout>
        <div class="checkout-main" data-main></div>
        <aside class="checkout-aside" data-aside aria-label="Order summary"></aside>
        <div class="pay-bar" data-pay-bar></div>
      </section>`;
  },

  mount(root) {
    const draft = getDraft();
    if (!draft) return null;
    const type = getType(draft.typeId);
    const resource = getResource(type, draft.resourceId);
    const mainEl = qs('[data-main]', root);
    const asideEl = qs('[data-aside]', root);
    const payBar = qs('[data-pay-bar]', root);
    let cardApi = null;

    const state = {
      players: draft.players || type.booking.players.default,
      notes: '',
      promoCode: '',
      promoError: '',
      useCredit: true,
      methodId: null,
      authTab: 'login',
      paying: false,
      paymentError: '',
    };

    const initMethod = (user) => {
      const methods = listMethods(user.id).filter((m) => !isExpired(m));
      const def = methods.find((m) => m.id === user.defaultPaymentMethodId) || methods[0];
      state.methodId = def ? def.id : 'new';
    };

    const selection = () => ({ ...draft, players: state.players });
    const currentQuote = (user) => quote({ ...selection(), promoCode: state.promoCode, userId: user?.id });
    const creditFor = (user, total) => (user && state.useCredit ? Math.min(walletBalance(user.id), total) : 0);

    /* ---------- sections ---------- */
    const holdHTML = () => html`<div class="hold-banner" data-hold>
      ${icon('timer', { size: 18 })}<span data-hold-text>Holding <b>${resource.name}</b> for you</span><b class="hold-clock mono" data-hold-clock>--:--</b>
    </div>`;

    const bookingSection = () => html`<section class="co-card">
      <div class="co-card-head"><h2>${icon('calendar-check', { size: 20 })}Your booking</h2><a class="link" href="${buildHash('/book', { type: draft.typeId, date: draft.date, duration: draft.duration, players: draft.players })}">Change</a></div>
      <div class="co-booking">
        ${dateBadge(draft.date)}
        <div>
          <h3>${resource.name} <span class="muted">· ${type.name}</span></h3>
          <p class="co-booking-meta">${icon('clock', { size: 15 })}${timeRange(draft.start, draft.start + draft.duration)} · ${fmtDuration(draft.duration)}</p>
          <p class="co-booking-meta">${icon('map-pin', { size: 15 })}${facility.name}, ${facility.address.city} TX</p>
          ${Object.keys(draft.addOns || {}).length ? html`<span class="chips">${type.addOns.filter((a) => draft.addOns[a.id]).map((a) => html`<span class="chip chip-soft">${icon(a.icon, { size: 13 })}${a.name}${draft.addOns[a.id] > 1 ? ` ×${draft.addOns[a.id]}` : ''}</span>`)}</span>` : ''}
        </div>
      </div>
    </section>`;

    const authGate = () => html`<section class="co-card co-auth">
      <div class="co-card-head"><h2>${icon('user', { size: 20 })}Log in or create an account</h2></div>
      <p class="co-muted">Your account keeps your bookings, receipts and refunds in one place. We’ll keep holding your slot.</p>
      <div class="tabs" role="tablist">
        <button type="button" role="tab" class="${cx('tab', state.authTab === 'login' && 'is-active')}" aria-selected="${state.authTab === 'login'}" data-auth-tab="login">Log in</button>
        <button type="button" role="tab" class="${cx('tab', state.authTab === 'signup' && 'is-active')}" aria-selected="${state.authTab === 'signup'}" data-auth-tab="signup">Create account</button>
      </div>
      <div data-auth-host>${state.authTab === 'login' ? loginFormHTML({ prefix: 'co-login', next: '#/checkout' }) : signupFormHTML({ prefix: 'co-signup' })}</div>
    </section>`;

    const detailsSection = (user) => html`<section class="co-card">
      <div class="co-card-head"><h2>${icon('users', { size: 20 })}Players & notes</h2></div>
      <div class="co-row">
        <div>
          <p class="label">Booked by</p>
          <p class="co-value">${fullName(user)} <span class="muted">· ${user.phone}</span></p>
        </div>
        <div>
          <p class="label" id="co-players-label">Players</p>
          <div class="stepper-input" role="group" aria-labelledby="co-players-label">
            <button type="button" class="step-btn" data-players="-1" aria-label="Fewer players"${raw(state.players <= type.booking.players.min ? ' disabled' : '')}>${icon('minus', { size: 16 })}</button>
            <output>${state.players}</output>
            <button type="button" class="step-btn" data-players="1" aria-label="More players"${raw(state.players >= type.booking.players.max ? ' disabled' : '')}>${icon('plus', { size: 16 })}</button>
          </div>
        </div>
      </div>
      <div class="field">
        <label class="label" for="co-notes">Notes for the GSC team <span class="optional">Optional</span></label>
        <textarea class="input textarea" id="co-notes" name="notes" rows="2" maxlength="300" placeholder="e.g. Need the machine set for leg-spin, junior batter (U-12)">${state.notes}</textarea>
      </div>
    </section>`;

    const waiverSection = (user) => {
      const ok = hasCurrentWaiver(user);
      return html`<section class="co-card" data-waiver-section>
        <div class="co-card-head"><h2>${icon('shield-check', { size: 20 })}Facility waiver</h2>${ok ? badge('On file', 'success', { iconName: 'check' }) : ''}</div>
        ${ok
          ? html`<p class="co-muted">Signed by ${user.waiver.signedBy} on ${dateOnly(user.waiver.signedAt)} (v${user.waiver.version}). <button type="button" class="link-btn" data-show-waiver>View</button></p>`
          : html`<div class="field field-check">
              <label class="check" for="co-waiver">
                <input type="checkbox" id="co-waiver" name="acceptWaiver">
                <span class="check-box" aria-hidden="true">${icon('check', { size: 14 })}</span>
                <span class="check-label">I accept the <button type="button" class="link-btn" data-show-waiver>assumption of risk, release of liability & facility rules</button> for myself and any minors in my group.</span>
              </label>
              <p class="error" data-error-for="acceptWaiver"></p>
            </div>`}
      </section>`;
    };

    const paymentSection = (user) => {
      const methods = listMethods(user.id);
      const balance = walletBalance(user.id);
      const q = currentQuote(user);
      const credit = creditFor(user, q.total);
      const due = q.total - credit;
      return html`<section class="co-card" data-payment-section>
        <div class="co-card-head"><h2>${icon('credit-card', { size: 20 })}Payment</h2><span class="secure-pill">${icon('lock', { size: 13 })}Secure</span></div>
        <div class="test-banner">${icon('flask', { size: 16 })}<span><b>Test mode.</b> No real money moves. Use <span class="mono">4242 4242 4242 4242</span> or pick a test card, including declines and 3-D Secure.</span></div>
        <div class="pay-error" data-pay-error role="alert" ${raw(state.paymentError ? '' : 'hidden')}>${icon('x-circle', { size: 18 })}<span>${state.paymentError}</span></div>
        ${balance > 0 ? html`<label class="${cx('credit-toggle', state.useCredit && 'is-on')}">
          <span class="credit-icon">${icon('wallet', { size: 20 })}</span>
          <span class="credit-text"><b>Use GSC credit</b><small>${money(balance)} available${state.useCredit ? ` · ${money(credit)} applied` : ''}</small></span>
          <span class="switch"><input type="checkbox" role="switch" data-use-credit${raw(state.useCredit ? ' checked' : '')}><span class="switch-track"><span class="switch-thumb"></span></span></span>
        </label>` : ''}
        <div data-methods ${raw(due > 0 ? '' : 'hidden')}>
          <p class="label">${credit > 0 ? `Pay the remaining ${money(due)} with` : 'Pay with'}</p>
          <div class="method-list" role="radiogroup" aria-label="Payment method">
            ${methods.map((m) => {
              const expired = isExpired(m);
              return html`<label class="${cx('radio-card method-card', expired && 'is-disabled')}">
                <input type="radio" name="method" value="${m.id}"${raw(state.methodId === m.id ? ' checked' : '')}${raw(expired ? ' disabled' : '')}>
                <span class="radio-card-body">
                  <span class="rc-icon">${brandMark(m.brand, { width: 38 })}</span>
                  <span class="rc-text"><b>${BRAND_LABEL[m.brand]} •••• ${m.last4}</b><small>${expired ? 'Expired' : `Expires ${String(m.expMonth).padStart(2, '0')}/${String(m.expYear).slice(-2)}`}${m.id === user.defaultPaymentMethodId ? ' · Default' : ''}</small></span>
                  <span class="rc-tick">${icon('check', { size: 14 })}</span>
                </span>
              </label>`;
            })}
            <label class="radio-card method-card">
              <input type="radio" name="method" value="new"${raw(state.methodId === 'new' ? ' checked' : '')}>
              <span class="radio-card-body">
                <span class="rc-icon rc-icon-plus">${icon('plus', { size: 18 })}</span>
                <span class="rc-text"><b>${methods.length ? 'Use a new card' : 'Add a card'}</b><small>Visa, Mastercard, Amex, Discover</small></span>
                <span class="rc-tick">${icon('check', { size: 14 })}</span>
              </span>
            </label>
          </div>
          <div class="new-card" data-new-card ${raw(state.methodId === 'new' ? '' : 'hidden')}>
            ${cardFormHTML({ prefix: 'co-card', showSave: true, holder: fullName(user), zip: user.address?.zip || '' })}
          </div>
        </div>
        ${due <= 0 ? html`<p class="paid-by-credit">${icon('check-circle', { size: 18 })}Fully covered by your GSC credit. No card needed.</p>` : ''}
      </section>`;
    };

    const asideHTML = (user) => {
      const q = currentQuote(user);
      const credit = creditFor(user, q.total);
      const due = q.total - credit;
      const deadline = freeCancelDeadline(draft);
      return html`<div class="summary-card">
        <h2 class="summary-title">Order summary</h2>
        <p class="summary-line">${resource.name} · ${dateMed(draft.date)} · ${timeRange(draft.start, draft.start + draft.duration)}</p>
        ${priceRows(q)}
        <div class="promo" data-promo>
          ${q.promo
            ? html`<div class="promo-applied">${icon('tag', { size: 16 })}<span><b>${q.promo.code}</b><small>${q.promo.description}</small></span><button type="button" class="icon-btn" data-remove-promo aria-label="Remove promo code">${icon('x', { size: 16 })}</button></div>`
            : html`<form class="promo-form" data-promo-form novalidate>
                <label class="sr-only" for="promo-input">Promo code</label>
                <div class="input-wrap has-icon">${icon('tag', { size: 16, className: 'input-icon' })}<input class="input" id="promo-input" name="promo" placeholder="Promo code" autocomplete="off" value="${state.promoInput || ''}"></div>
                <button class="btn btn-secondary" type="submit">Apply</button>
              </form>
              <p class="error" data-promo-error>${state.promoError}</p>
              <p class="promo-hint">Try <button type="button" class="link-btn mono" data-promo-try="GSC5">GSC5</button> or <button type="button" class="link-btn mono" data-promo-try="WINTERCUP">WINTERCUP</button></p>`}
        </div>
        ${credit > 0 ? html`<dl class="price-rows due-rows">
          <div class="price-row is-credit"><dt><span>GSC credit applied</span></dt><dd>−${money(credit)}</dd></div>
          <div class="price-row is-total"><dt><span>Due today</span></dt><dd>${money(due)}</dd></div>
        </dl>` : ''}
        ${user
          ? html`<button type="button" class="btn btn-primary btn-lg btn-block pay-btn" data-pay>${icon('lock', { size: 18 })}<span>${due > 0 ? `Pay ${money(due)}` : 'Confirm booking'}</span></button>`
          : html`<button type="button" class="btn btn-primary btn-lg btn-block" data-scroll-auth>${icon('log-in', { size: 18 })}<span>Log in to pay</span></button>`}
        <p class="summary-policy">${icon('undo', { size: 15 })}<span>${deadline.passed ? 'Inside 24 hours: partial or no refund on cancellation.' : `Free cancellation until ${dateMed(deadline.date)}, ${time12(deadline.minutes)}.`} <a class="link" href="#/policies" target="_blank">Policy</a></span></p>
        <ul class="trust-row">
          <li>${icon('lock', { size: 14 })}TLS encrypted</li>
          <li>${icon('shield-check', { size: 14 })}3-D Secure</li>
          <li>${icon('credit-card', { size: 14 })}PCI tokenized</li>
        </ul>
      </div>`;
    };

    const payBarHTML = (user) => {
      if (!user) return '';
      const q = currentQuote(user);
      const due = q.total - creditFor(user, q.total);
      return html`<div class="pay-bar-inner"><span><small>Due today</small><b>${money(due)}</b></span><button type="button" class="btn btn-primary" data-pay>${icon('lock', { size: 16 })}<span>${due > 0 ? 'Pay now' : 'Confirm'}</span></button></div>`;
    };

    /* ---------- render ---------- */
    const renderAside = () => {
      const user = currentUser();
      asideEl.innerHTML = String(asideHTML(user));
      payBar.innerHTML = String(payBarHTML(user));
    };

    const renderMain = () => {
      const user = currentUser();
      if (user && !state.methodId) initMethod(user);
      mainEl.innerHTML = String(html`
        ${holdHTML()}
        ${bookingSection()}
        ${user ? html`${detailsSection(user)}${waiverSection(user)}${paymentSection(user)}` : authGate()}`);
      cardApi = qs('[data-card-form]', mainEl) ? mountCardForm(mainEl) : null;
      if (!user) bindAuth();
      updateHold();
    };

    const refreshPayment = () => {
      // re-render payment section without losing a half-typed card: only toggle visibility & labels
      const user = currentUser();
      const section = qs('[data-payment-section]', mainEl);
      if (!user || !section) return;
      const q = currentQuote(user);
      const credit = creditFor(user, q.total);
      const due = q.total - credit;
      qs('[data-methods]', section).hidden = due <= 0;
      const label = qs('[data-methods] > .label', section);
      if (label) label.textContent = credit > 0 ? `Pay the remaining ${money(due)} with` : 'Pay with';
      const ct = qs('.credit-toggle', section);
      if (ct) {
        ct.classList.toggle('is-on', state.useCredit);
        qs('.credit-text small', ct).textContent = `${money(walletBalance(user.id))} available${state.useCredit ? ` · ${money(credit)} applied` : ''}`;
      }
      let paid = qs('.paid-by-credit', section);
      if (due <= 0 && !paid) {
        section.insertAdjacentHTML('beforeend', `<p class="paid-by-credit">${icon('check-circle', { size: 18 })}Fully covered by your GSC credit. No card needed.</p>`);
      } else if (due > 0 && paid) paid.remove();
      qs('[data-new-card]', section).hidden = state.methodId !== 'new';
    };

    const renderAll = () => {
      renderMain();
      renderAside();
    };

    function bindAuth() {
      const loginForm = qs('[data-login-form]', mainEl);
      const signupForm = qs('[data-signup-form]', mainEl);
      const done = () => {
        state.methodId = null;
        renderAll();
        qs('[data-checkout]', root)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      if (loginForm) bindLoginForm(loginForm, done);
      if (signupForm) bindSignupForm(signupForm, done);
    }

    /* ---------- hold timer ---------- */
    let expiredShown = false;
    function updateHold() {
      const ms = holdRemainingMs();
      const clock = qs('[data-hold-clock]', mainEl);
      const banner = qs('[data-hold]', mainEl);
      if (!clock || !banner) return;
      if (ms <= 0) {
        banner.classList.add('is-expired');
        qs('[data-hold-text]', banner).innerHTML = `Your hold on <b>${resource.name}</b> expired`;
        clock.outerHTML = '<button type="button" class="btn btn-secondary btn-sm" data-renew>Hold again</button>';
        if (!expiredShown) {
          expiredShown = true;
          toast({ title: 'Your slot hold expired', message: 'You can still pay. We’ll re-check availability.', tone: 'warning' });
        }
        return;
      }
      const s = Math.ceil(ms / 1000);
      clock.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      banner.classList.toggle('is-urgent', s <= 60);
    }
    const timer = setInterval(updateHold, 1000);

    /* ---------- payment ---------- */
    function showPayError(message) {
      state.paymentError = message;
      const el = qs('[data-pay-error]', mainEl);
      if (!el) return toast({ title: 'Payment failed', message, tone: 'error' });
      el.hidden = !message;
      qs('span', el).textContent = message;
      if (message) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    async function pay(btn) {
      if (state.paying) return;
      const user = currentUser();
      if (!user) return;
      showPayError('');
      const waiverBox = qs('[name="acceptWaiver"]', mainEl);
      if (!hasCurrentWaiver(user) && !waiverBox?.checked) {
        const err = qs('[data-error-for="acceptWaiver"]', mainEl);
        if (err) err.textContent = 'Please accept the facility waiver to continue.';
        qs('[data-waiver-section]', mainEl)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        waiverBox?.focus({ preventScroll: true });
        return;
      }
      const q = currentQuote(user);
      const due = q.total - creditFor(user, q.total);
      let newCard = null;
      let saveCard = true;
      if (due > 0) {
        if (state.methodId === 'new') {
          if (!cardApi?.validate()) {
            qs('[data-new-card]', mainEl)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          newCard = cardApi.values();
          saveCard = cardApi.options().save;
        } else if (!state.methodId) {
          showPayError('Choose a payment method.');
          return;
        }
      }
      if (!isSlotAvailable(draft, { userId: user.id })) {
        const back = await confirmDialog({ title: 'This slot is no longer available', message: `${resource.name} at ${time12(draft.start)} was just booked. Pick another time; your details are saved.`, confirmLabel: 'Choose another time', cancelLabel: 'Stay here', icon: 'calendar-x', tone: 'danger' });
        if (back) navigate(buildHash('/book', { type: draft.typeId, date: draft.date, duration: draft.duration }));
        return;
      }
      if (holdRemainingMs() <= 0) renewHold();

      state.paying = true;
      qsa('[data-pay]', root).forEach((b) => setBusy(b, true, 'Processing…'));
      const overlay = processingOverlay('Securing your lane…');
      try {
        const booking = await checkout({
          user,
          draft: selection(),
          players: state.players,
          notes: qs('[name="notes"]', mainEl)?.value || '',
          promoCode: state.promoCode,
          methodId: state.methodId !== 'new' ? state.methodId : null,
          newCard,
          saveCard,
          useCredit: state.useCredit,
          acceptWaiver: true,
          onStatus: (t) => overlay.update(t),
          onAction: (intent) => threeDSChallenge({ amount: intent.amount, brand: intent.paymentMethod.brand, last4: intent.paymentMethod.last4 }),
        });
        await overlay.success('Booking confirmed!');
        clearDraft();
        navigate(`/booking/${booking.id}?confirmed=1`);
      } catch (err) {
        overlay.close();
        state.paying = false;
        qsa('[data-pay]', root).forEach((b) => setBusy(b, false));
        if (err instanceof GatewayError) {
          if (err.fields) {
            cardApi?.showErrors(err.fields);
          } else {
            showPayError(`${err.declineCode === 'insufficient_funds' ? 'Payment declined. ' : ''}${err.message}`);
          }
          toast({ title: 'Payment not completed', message: err.message, tone: 'error' });
        } else if (err instanceof BookingError) {
          if (err.code === 'slot_taken') {
            const back = await confirmDialog({ title: 'Slot no longer available', message: err.message, confirmLabel: 'Choose another time', icon: 'calendar-x', tone: 'danger' });
            if (back) navigate('/book');
          } else if (err.code === 'promo') {
            state.promoCode = '';
            state.promoError = err.message;
            renderAside();
          } else {
            showPayError(err.message);
          }
        } else {
          console.error(err);
          showPayError('Something went wrong. Please try again.');
        }
      }
    }

    /* ---------- events ---------- */
    const offs = [
      on(root, 'click', '[data-auth-tab]', (e, b) => {
        state.authTab = b.dataset.authTab;
        renderMain();
      }),
      on(root, 'click', '[data-scroll-auth]', () => qs('.co-auth', root)?.scrollIntoView({ behavior: 'smooth', block: 'center' })),
      on(root, 'click', '[data-show-waiver]', (e) => {
        e.preventDefault();
        showWaiver();
      }),
      on(root, 'change', '[name="acceptWaiver"]', () => {
        const err = qs('[data-error-for="acceptWaiver"]', mainEl);
        if (err) err.textContent = '';
      }),
      on(root, 'click', '[data-players]', (e, b) => {
        const { min, max } = type.booking.players;
        state.players = Math.min(max, Math.max(min, state.players + Number(b.dataset.players)));
        const group = b.closest('.stepper-input');
        qs('output', group).textContent = state.players;
        qsa('[data-players]', group).forEach((x) => {
          x.disabled = (x.dataset.players === '-1' && state.players <= min) || (x.dataset.players === '1' && state.players >= max);
        });
      }),
      on(root, 'input', '[name="notes"]', (e, t) => { state.notes = t.value; }),
      on(root, 'change', '[data-use-credit]', (e, input) => {
        state.useCredit = input.checked;
        refreshPayment();
        renderAside();
      }),
      on(root, 'change', '[name="method"]', (e, input) => {
        state.methodId = input.value;
        showPayError('');
        refreshPayment();
        if (input.value === 'new') setTimeout(() => cardApi?.focus(), 50);
      }),
      on(root, 'submit', '[data-promo-form]', (e, form) => {
        e.preventDefault();
        const code = form.promo.value.trim().toUpperCase();
        state.promoInput = code;
        if (!code) return;
        const qt = quote({ ...selection(), promoCode: code, userId: currentUser()?.id });
        if (qt.promoError) {
          state.promoError = qt.promoError;
          renderAside();
          qs('#promo-input', root)?.focus();
        } else {
          state.promoCode = code;
          state.promoError = '';
          state.promoInput = '';
          renderAside();
          refreshPayment();
          toast({ title: `${code} applied`, message: `You saved ${money(qt.discount)}.`, tone: 'success', duration: 2800 });
        }
      }),
      on(root, 'click', '[data-promo-try]', (e, b) => {
        const input = qs('#promo-input', root);
        if (input) {
          input.value = b.dataset.promoTry;
          qs('[data-promo-form]', root).requestSubmit();
        }
      }),
      on(root, 'click', '[data-remove-promo]', () => {
        state.promoCode = '';
        renderAside();
        refreshPayment();
      }),
      on(root, 'click', '[data-renew]', () => {
        if (isSlotAvailable(draft, { userId: currentUser()?.id })) {
          renewHold();
          expiredShown = false;
          renderMain();
          toast({ title: 'Slot held again', message: `${facility.bookingRules.holdMinutes} more minutes.`, tone: 'success' });
        } else {
          toast({ title: 'That slot was taken', message: 'Please choose another time.', tone: 'error' });
          navigate('/book');
        }
      }),
      on(root, 'click', '[data-pay]', (e, b) => pay(b)),
    ];
    const offAuth = bus.on(EVT.AUTH, () => {
      if (!state.paying) renderAside();
    });

    renderAll();
    return () => {
      offs.forEach((off) => off());
      offAuth();
      clearInterval(timer);
    };
  },
};
