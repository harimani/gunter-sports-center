/**
 * Gunter Sports Center: booking prototype bootstrap.
 * Seeds demo data, mounts the chrome (header/footer), registers routes and starts the router.
 */
import { defineRoutes, startRouter, render, currentPath } from './lib/router.js';
import { bus, EVT } from './lib/bus.js';
import { icon } from './lib/icons.js';
import { passwordStrength } from './lib/validate.js';
import { formatPhone } from './lib/format.js';
import { currentUser, fullName } from './services/auth.js';
import { seedIfNeeded } from './services/seed.js';
import { mountHeader } from './ui/header.js';
import { renderFooter } from './ui/footer.js';
import { homeView } from './views/home.js';
import { bookView } from './views/book.js';
import { checkoutView } from './views/checkout.js';
import { bookingDetailView } from './views/booking-detail.js';
import { loginView, signupView, forgotView } from './views/auth.js';
import { accountLayout, accountOverviewView, myBookingsView } from './views/account.js';
import { paymentMethodsView, billingView } from './views/account-payments.js';
import { profileView, securityView, notificationsView } from './views/account-settings.js';
import { facilitiesView, pricingView, contactView, policiesView, notFoundView } from './views/info.js';
import { galleryView } from './views/gallery.js';
import { demoView } from './views/demo.js';

const account = (view) => ({ view, auth: true, layout: accountLayout });

defineRoutes([
  { path: '/', view: homeView },
  { path: '/book', view: bookView },
  { path: '/checkout', view: checkoutView },
  { path: '/booking/:id', view: bookingDetailView, auth: true },
  { path: '/facilities', view: facilitiesView },
  { path: '/pricing', view: pricingView },
  { path: '/gallery', view: galleryView },
  { path: '/contact', view: contactView },
  { path: '/policies', view: policiesView },
  { path: '/login', view: loginView, guestOnly: true },
  { path: '/signup', view: signupView, guestOnly: true },
  { path: '/forgot', view: forgotView, guestOnly: true },
  { path: '/account', ...account(accountOverviewView) },
  { path: '/account/bookings', ...account(myBookingsView) },
  { path: '/account/payments', ...account(paymentMethodsView) },
  { path: '/account/billing', ...account(billingView) },
  { path: '/account/profile', ...account(profileView) },
  { path: '/account/security', ...account(securityView) },
  { path: '/account/notifications', ...account(notificationsView) },
  { path: '/demo', view: demoView },
]);

/** Behaviours shared by every form on every page. */
function bindGlobalUI() {
  document.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-toggle-password]');
    if (!toggle) return;
    const input = toggle.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    toggle.innerHTML = String(icon(show ? 'eye-off' : 'eye', { size: 18 }));
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('input[type="password"], input[data-pw]')) {
      const meter = el.closest('.field')?.querySelector('[data-pw-meter]');
      if (meter) {
        const s = passwordStrength(el.value);
        meter.dataset.score = el.value ? String(s.score) : '';
        meter.querySelector('.pw-label').textContent = el.value ? `${s.label} password` : 'Use 8+ characters with A–Z, a–z and 0–9';
      }
    }
    if (el.matches('input[type="tel"]')) {
      const atEnd = el.selectionStart === el.value.length;
      const formatted = formatPhone(el.value);
      if (formatted !== el.value && (atEnd || e.inputType?.startsWith('insert'))) el.value = formatted;
    }
    // clear an inline error as soon as the user edits the field
    const field = el.closest?.('.field.has-error');
    if (field) {
      field.classList.remove('has-error');
      const err = field.querySelector('.error');
      if (err) err.textContent = '';
      el.removeAttribute('aria-invalid');
    }
  });

  // Keep the account hero in sync when the profile changes
  bus.on(EVT.AUTH, () => {
    const user = currentUser();
    if (!user) {
      const p = currentPath();
      if (p.startsWith('/account') || p.startsWith('/booking/')) render();
      return;
    }
    const name = document.querySelector('.account-name');
    if (name) name.textContent = fullName(user);
  });
}

async function boot() {
  try {
    await seedIfNeeded();
  } catch (err) {
    console.error('[boot] demo seed failed', err);
  }
  mountHeader(document.getElementById('header'));
  document.getElementById('footer').innerHTML = String(renderFooter());
  bindGlobalUI();
  startRouter({ outlet: document.getElementById('view'), getUser: currentUser, notFound: { view: notFoundView } });
  document.documentElement.classList.add('is-ready');
}

boot();
