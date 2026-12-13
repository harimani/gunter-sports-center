/** Login, sign-up, forgot & reset password. Forms are reusable (checkout embeds them inline). */
import { html, raw } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, formData, showFieldErrors, setBusy } from '../lib/dom.js';
import { field, passwordField, checkbox, selectField } from '../ui/components.js';
import { logIn, signUp, requestPasswordReset, resetPassword, AuthError } from '../services/auth.js';
import { DEMO } from '../services/seed.js';
import { toast } from '../ui/toast.js';
import { openModal } from '../ui/modal.js';
import { navigate, buildHash } from '../lib/router.js';
import { waiver } from '../config/policies.js';
import { facility } from '../config/facility.js';
import { isEmail, isUSPhone, isStrongEnough } from '../lib/validate.js';

/* ---------------- Reusable forms ---------------- */

export function loginFormHTML({ prefix = 'login', next = '' } = {}) {
  return html`<form class="auth-form" data-login-form novalidate>
    ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', iconName: 'mail', id: `${prefix}-email`, placeholder: 'you@example.com', required: true })}
    ${passwordField({ id: `${prefix}-password`, placeholder: 'Your password' })}
    <div class="auth-row">
      ${checkbox({ name: 'remember', label: 'Keep me signed in', checked: true, id: `${prefix}-remember` })}
      <a class="link" href="${buildHash('/forgot', { next })}">Forgot password?</a>
    </div>
    <p class="form-error" data-form-error role="alert" hidden></p>
    <button class="btn btn-primary btn-lg btn-block" type="submit">${icon('log-in', { size: 18 })}<span>Log in</span></button>
    <div class="demo-hint">
      <span class="demo-hint-icon">${icon('sparkles', { size: 18 })}</span>
      <span><b>Try the demo account</b><small>${DEMO.email} · ${DEMO.password}</small></span>
      <button type="button" class="btn btn-secondary btn-sm" data-fill-demo>Use demo</button>
    </div>
  </form>`;
}

export function signupFormHTML({ prefix = 'signup' } = {}) {
  return html`<form class="auth-form" data-signup-form novalidate>
    <div class="field-row">
      ${field({ name: 'firstName', label: 'First name', autocomplete: 'given-name', id: `${prefix}-first`, required: true })}
      ${field({ name: 'lastName', label: 'Last name', autocomplete: 'family-name', id: `${prefix}-last`, required: true })}
    </div>
    ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', iconName: 'mail', id: `${prefix}-email`, placeholder: 'you@example.com', required: true })}
    ${field({ name: 'phone', label: 'Mobile number', type: 'tel', autocomplete: 'tel-national', iconName: 'smartphone', id: `${prefix}-phone`, placeholder: '(469) 555-0123', hint: 'For booking reminders and rain-out alerts.', required: true })}
    ${passwordField({ id: `${prefix}-password`, autocomplete: 'new-password', meter: true, placeholder: 'Create a password' })}
    ${selectField({
      name: 'role',
      label: 'I’m signing up as',
      id: `${prefix}-role`,
      optional: true,
      options: [
        { value: '', label: 'Select…' },
        { value: 'Player', label: 'A player' },
        { value: 'Parent / guardian', label: 'A parent or guardian' },
        { value: 'Coach', label: 'A coach' },
        { value: 'Team captain', label: 'A team captain / manager' },
      ],
    })}
    ${checkbox({ name: 'acceptTerms', id: `${prefix}-terms`, label: `I agree to the <a href="#/policies?s=terms" target="_blank">Terms</a> and accept the <button type="button" class="link-btn" data-show-waiver>facility waiver</button> (v${waiver.version}).`, required: true })}
    ${checkbox({ name: 'marketing', id: `${prefix}-marketing`, label: 'Send me news on events, camps and new facilities.' })}
    <p class="form-error" data-form-error role="alert" hidden></p>
    <button class="btn btn-primary btn-lg btn-block" type="submit">${icon('user', { size: 18 })}<span>Create account</span></button>
  </form>`;
}

function formError(form, message) {
  const el = qs('[data-form-error]', form);
  if (!el) return;
  el.textContent = message || '';
  el.hidden = !message;
}

export function bindLoginForm(form, onSuccess) {
  qs('[data-fill-demo]', form)?.addEventListener('click', () => {
    form.email.value = DEMO.email;
    form.password.value = DEMO.password;
    showFieldErrors(form, {});
    formError(form, '');
    qs('button[type="submit"]', form).focus();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = formData(form);
    const errors = {};
    if (!isEmail(data.email)) errors.email = 'Enter a valid email address.';
    if (!form.password.value) errors.password = 'Enter your password.';
    showFieldErrors(form, errors);
    formError(form, '');
    if (Object.keys(errors).length) return;
    const btn = qs('button[type="submit"]', form);
    setBusy(btn, true, 'Logging in…');
    try {
      const user = await logIn({ email: data.email, password: form.password.value, remember: data.remember });
      toast({ title: `Welcome back, ${user.firstName}!`, tone: 'success', duration: 3000 });
      onSuccess?.(user);
    } catch (err) {
      setBusy(btn, false);
      if (err instanceof AuthError && err.field) showFieldErrors(form, { [err.field]: err.message });
      else formError(form, err.message);
    }
  });
}

export function bindSignupForm(form, onSuccess) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = formData(form);
    data.password = form.password.value;
    // Instant client-side checks (the service validates again, as a server would)
    const errors = {};
    if (!data.firstName) errors.firstName = 'Enter your first name.';
    if (!data.lastName) errors.lastName = 'Enter your last name.';
    if (!isEmail(data.email)) errors.email = 'Enter a valid email address.';
    if (!isUSPhone(data.phone)) errors.phone = 'Enter a valid US mobile number.';
    if (!isStrongEnough(data.password)) errors.password = 'Use 8+ characters with upper & lower case letters and a number.';
    if (!data.acceptTerms) errors.acceptTerms = 'Please accept the terms and facility waiver to continue.';
    if (!showFieldErrors(form, errors)) return;
    const btn = qs('button[type="submit"]', form);
    setBusy(btn, true, 'Creating account…');
    formError(form, '');
    try {
      const user = await signUp(data);
      toast({ title: `Welcome to GSC, ${user.firstName}!`, message: 'Your account is ready.', tone: 'success' });
      onSuccess?.(user);
    } catch (err) {
      setBusy(btn, false);
      if (err.fields) showFieldErrors(form, err.fields);
      else formError(form, err.message);
    }
  });
}

export function showWaiver() {
  openModal({
    title: waiver.title,
    subtitle: `Version ${waiver.version}`,
    size: 'lg',
    body: String(html`<div class="waiver">
      ${waiver.sections.map((s) => html`<h3>${s.heading}</h3><p>${s.body}</p>`)}
      <p class="waiver-note">${icon('info', { size: 16 })}${waiver.disclaimer}</p>
    </div>`),
    footer: '<button type="button" class="btn btn-primary" data-modal-close>Done</button>',
  });
}

/* ---------------- Page shell ---------------- */

function authShell({ title, lead, form, footer }) {
  return html`<section class="auth">
    <div class="auth-visual" aria-hidden="true">
      <img src="assets/img/gallery/academy-sunset-session.jpg" alt="">
      <div class="auth-visual-inner">
        <img class="auth-logo" src="assets/img/brand/logo-sm.png" alt="" width="72" height="66">
        <p class="auth-quote">“${facility.motto}”</p>
        <ul class="auth-perks">
          <li>${icon('calendar-check', { size: 18 })}Book lanes in seconds, 24/7</li>
          <li>${icon('credit-card', { size: 18 })}Save cards & pay in one tap</li>
          <li>${icon('undo', { size: 18 })}Cancel & get refunds yourself</li>
          <li>${icon('bell', { size: 18 })}Reminders & rain-out alerts</li>
        </ul>
      </div>
    </div>
    <div class="auth-panel">
      <div class="auth-card">
        <a class="auth-brand" href="#/"><img src="assets/img/brand/logo-sm.png" alt="" width="44" height="40"><span>Gunter Sports Center</span></a>
        <h1 class="auth-title">${title}</h1>
        <p class="auth-lead">${raw(String(lead))}</p>
        ${form}
        ${footer ? html`<p class="auth-foot">${raw(String(footer))}</p>` : ''}
      </div>
    </div>
  </section>`;
}

const afterAuth = (ctx) => navigate(ctx.query.next || '#/account');

export const loginView = {
  title: 'Log in',
  render: (ctx) =>
    authShell({
      title: 'Welcome back',
      lead: 'Log in to book lanes, manage bookings and payments.',
      form: loginFormHTML({ next: ctx.query.next }),
      footer: `New to GSC? <a class="link" href="${buildHash('/signup', { next: ctx.query.next })}">Create an account</a>`,
    }),
  mount(root, ctx) {
    bindLoginForm(qs('[data-login-form]', root), () => afterAuth(ctx));
  },
};

export const signupView = {
  title: 'Create account',
  render: (ctx) =>
    authShell({
      title: 'Create your account',
      lead: 'One account for bookings, receipts, refunds and your facility waiver.',
      form: signupFormHTML(),
      footer: `Already have an account? <a class="link" href="${buildHash('/login', { next: ctx.query.next })}">Log in</a>`,
    }),
  mount(root, ctx) {
    const off = on(root, 'click', '[data-show-waiver]', (e) => {
      e.preventDefault();
      showWaiver();
    });
    bindSignupForm(qs('[data-signup-form]', root), () => navigate(ctx.query.next || '#/account?welcome=1'));
    return off;
  },
};

export const forgotView = {
  title: 'Reset password',
  render: () =>
    authShell({
      title: 'Reset your password',
      lead: 'Enter your account email and we’ll send a 6-digit code.',
      form: html`<div data-forgot>
        <form class="auth-form" data-forgot-form novalidate>
          ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', iconName: 'mail', placeholder: 'you@example.com', required: true })}
          <button class="btn btn-primary btn-lg btn-block" type="submit">${icon('mail', { size: 18 })}<span>Send reset code</span></button>
        </form>
      </div>`,
      footer: '<a class="link" href="#/login">Back to log in</a>',
    }),
  mount(root, ctx) {
    const host = qs('[data-forgot]', root);
    const step1 = qs('[data-forgot-form]', root);
    step1.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = step1.email.value.trim();
      if (!isEmail(email)) {
        showFieldErrors(step1, { email: 'Enter a valid email address.' });
        return;
      }
      const btn = qs('button', step1);
      setBusy(btn, true, 'Sending…');
      const { code } = await requestPasswordReset(email);
      host.innerHTML = String(html`
        <div class="notice notice-info">${icon('mail', { size: 18 })}<div><b>Check your inbox</b><span>If an account exists for ${email}, a code is on its way. <em>Prototype: your code is <strong class="mono">${code}</strong>.</em></span></div></div>
        <form class="auth-form" data-reset-form novalidate>
          <input type="hidden" name="email" value="${email}">
          ${field({ name: 'code', label: '6-digit code', inputmode: 'numeric', autocomplete: 'one-time-code', iconName: 'key', maxlength: 6, placeholder: '123456', required: true })}
          ${passwordField({ name: 'password', label: 'New password', autocomplete: 'new-password', meter: true, id: 'reset-password' })}
          <p class="form-error" data-form-error role="alert" hidden></p>
          <button class="btn btn-primary btn-lg btn-block" type="submit">${icon('check', { size: 18 })}<span>Reset password & log in</span></button>
        </form>`);
      const step2 = qs('[data-reset-form]', host);
      step2.code.focus();
      step2.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = qs('button[type="submit"]', step2);
        setBusy(b, true, 'Resetting…');
        try {
          await resetPassword({ email, code: step2.code.value, password: step2.password.value });
          toast({ title: 'Password updated', message: 'You’re logged in.', tone: 'success' });
          navigate(ctx.query.next || '#/account');
        } catch (err) {
          setBusy(b, false);
          if (err.field && err.field !== 'email') showFieldErrors(step2, { [err.field]: err.message });
          else {
            const fe = qs('[data-form-error]', step2);
            fe.textContent = err.message;
            fe.hidden = false;
          }
        }
      });
    });
  },
};
