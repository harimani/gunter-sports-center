import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { bus, EVT } from '../lib/bus.js';
import { qs, qsa, on, lockScroll, unlockScroll } from '../lib/dom.js';
import { relativeTime } from '../lib/format.js';
import { currentUser, logOut, fullName } from '../services/auth.js';
import { listNotifications, unreadCount, markAllRead, markRead } from '../services/notifications.js';
import { avatar } from './components.js';
import { navigate, currentPath } from '../lib/router.js';
import { toast } from './toast.js';
import { facility } from '../config/facility.js';

const NAV = [
  { href: '#/', path: '/', label: 'Home', exact: true },
  { href: '#/facilities', path: '/facilities', label: 'Facilities' },
  { href: '#/pricing', path: '/pricing', label: 'Pricing' },
  { href: '#/gallery', path: '/gallery', label: 'Gallery' },
  { href: '#/contact', path: '/contact', label: 'Contact Us' },
];

const ACCOUNT_LINKS = [
  { href: '#/account', label: 'Dashboard', icon: 'home' },
  { href: '#/account/bookings', label: 'My bookings', icon: 'calendar-check' },
  { href: '#/account/payments', label: 'Payment methods', icon: 'credit-card' },
  { href: '#/account/billing', label: 'Billing history', icon: 'receipt' },
  { href: '#/account/profile', label: 'Profile & settings', icon: 'user' },
];

const NOTIF_ICON = { booking: 'calendar-check', cancel: 'calendar-x', weather: 'rain', reminder: 'bell', welcome: 'sparkles', security: 'shield-check', info: 'info' };

function userActions(user) {
  if (!user) {
    return html`<a class="btn btn-ghost btn-sm hide-sm" href="#/login">Log in</a>
      <a class="btn btn-primary btn-sm" href="#/book">${icon('calendar', { size: 16 })}<span>Book a lane</span></a>`;
  }
  const unread = unreadCount(user.id);
  return html`<a class="btn btn-primary btn-sm hide-sm" href="#/book">${icon('calendar', { size: 16 })}<span>Book a lane</span></a>
    <div class="dropdown" data-dropdown="notifications">
      <button type="button" class="icon-btn has-badge" data-dropdown-toggle aria-haspopup="true" aria-expanded="false" aria-label="Notifications${unread ? `, ${unread} unread` : ''}">
        ${icon('bell', { size: 20 })}${unread ? html`<span class="dot-badge">${unread > 9 ? '9+' : unread}</span>` : ''}
      </button>
      <div class="dropdown-panel notif-panel" role="dialog" aria-label="Notifications" hidden>${notificationsPanel(user)}</div>
    </div>
    <div class="dropdown" data-dropdown="user">
      <button type="button" class="user-btn" data-dropdown-toggle aria-haspopup="true" aria-expanded="false">
        ${avatar(user, { size: 34 })}<span class="user-btn-name hide-md">${user.firstName}</span>${icon('chevron-down', { size: 16, className: 'hide-md' })}
      </button>
      <div class="dropdown-panel user-panel" hidden>
        <div class="user-panel-head">${avatar(user, { size: 44 })}<div><strong>${fullName(user)}</strong><small>${user.email}</small></div></div>
        <nav class="menu-list">
          ${ACCOUNT_LINKS.map((l) => html`<a href="${l.href}" class="menu-item">${icon(l.icon, { size: 18 })}<span>${l.label}</span></a>`)}
        </nav>
        <button type="button" class="menu-item menu-item-danger" data-logout>${icon('log-out', { size: 18 })}<span>Log out</span></button>
      </div>
    </div>`;
}

function notificationsPanel(user) {
  const items = listNotifications(user.id).slice(0, 8);
  return html`
    <div class="notif-head"><strong>Notifications</strong>${items.some((n) => !n.read) ? html`<button type="button" class="link-btn" data-mark-all>Mark all read</button>` : ''}</div>
    ${items.length
      ? html`<ul class="notif-list">${items.map((n) => html`
        <li><a href="${n.link || '#/account'}" class="${cx('notif', !n.read && 'is-unread')}" data-notif="${n.id}">
          <span class="${cx('notif-icon', `k-${n.kind}`)}">${icon(NOTIF_ICON[n.kind] || 'info', { size: 18 })}</span>
          <span class="notif-text"><b>${n.title}</b><span>${n.body}</span><small>${relativeTime(n.createdAt)}</small></span>
        </a></li>`)}</ul>`
      : html`<p class="notif-empty">You’re all caught up.</p>`}
    <p class="notif-foot">${icon('mail', { size: 14 })} Copies are emailed to ${user.email}</p>`;
}

function drawer(user) {
  return html`
    <div class="drawer-head">
      <a class="brand" href="#/"><img src="assets/img/brand/logo-sm.png" alt="" width="40" height="37"><span class="brand-text"><strong>Gunter Sports Center</strong></span></a>
      <button type="button" class="icon-btn" data-drawer-close aria-label="Close menu">${icon('x', { size: 22 })}</button>
    </div>
    ${user ? html`<div class="drawer-user">${avatar(user, { size: 44 })}<div><strong>${fullName(user)}</strong><small>${user.email}</small></div></div>` : ''}
    <nav class="drawer-nav" aria-label="Mobile">
      <a href="#/book" class="drawer-link" data-nav="/book">${icon('calendar', { size: 20 })}Book a lane</a>
      ${NAV.map((l) => html`<a href="${l.href}" class="drawer-link" data-nav="${l.path}">${icon({ '/': 'home', '/book': 'calendar', '/facilities': 'layers', '/pricing': 'tag', '/gallery': 'image', '/contact': 'map-pin' }[l.path], { size: 20 })}${l.label}</a>`)}
    </nav>
    ${user
      ? html`<p class="drawer-label">My account</p><nav class="drawer-nav">${ACCOUNT_LINKS.map((l) => html`<a href="${l.href}" class="drawer-link">${icon(l.icon, { size: 20 })}${l.label}</a>`)}
          <button type="button" class="drawer-link is-danger" data-logout>${icon('log-out', { size: 20 })}Log out</button></nav>`
      : html`<div class="drawer-cta"><a class="btn btn-primary btn-block" href="#/book">Book a lane</a><a class="btn btn-secondary btn-block" href="#/login">Log in</a><a class="btn btn-ghost btn-block" href="#/signup">Create account</a></div>`}
    <div class="drawer-foot"><a href="tel:${facility.phoneE164}">${icon('phone', { size: 16 })}${facility.phone}</a></div>`;
}

export function renderHeader() {
  const user = currentUser();
  return html`
    <a class="skip-link" href="#view">Skip to content</a>
    <header class="site-header" data-header>
      <div class="container header-inner">
        <a class="brand" href="#/" aria-label="Gunter Sports Center home">
          <img src="assets/img/brand/logo-sm.png" alt="" width="46" height="42">
          <span class="brand-text"><strong>Gunter Sports Center</strong><small>Natural-turf cricket · Gunter, TX</small></span>
        </a>
        <nav class="main-nav" aria-label="Primary">
          ${NAV.map((l) => html`<a href="${l.href}" data-nav="${l.path}">${l.label}</a>`)}
        </nav>
        <div class="header-actions" data-header-actions>${userActions(user)}</div>
        <button type="button" class="icon-btn nav-toggle" data-drawer-open aria-label="Open menu" aria-expanded="false" aria-controls="mobile-drawer">${icon('menu', { size: 24 })}</button>
      </div>
    </header>
    <div class="drawer-backdrop" data-drawer hidden>
      <aside class="drawer" id="mobile-drawer" aria-label="Menu">${drawer(user)}</aside>
    </div>`;
}

export function mountHeader(root) {
  root.innerHTML = String(renderHeader());
  const header = qs('[data-header]', root);
  const actions = qs('[data-header-actions]', root);
  const drawerWrap = qs('[data-drawer]', root);
  const drawerEl = qs('.drawer', root);

  const closeDropdowns = (except) => {
    qsa('[data-dropdown]', root).forEach((dd) => {
      if (dd === except) return;
      qs('.dropdown-panel', dd).hidden = true;
      qs('[data-dropdown-toggle]', dd).setAttribute('aria-expanded', 'false');
    });
  };

  const refreshUser = () => {
    const user = currentUser();
    actions.innerHTML = String(userActions(user));
    drawerEl.innerHTML = String(drawer(user));
    setActive();
  };

  const setActive = () => {
    const path = currentPath();
    qsa('[data-nav]', root).forEach((a) => {
      const activeLink = a.dataset.nav === '/' ? path === '/' : path === a.dataset.nav || path.startsWith(`${a.dataset.nav}/`);
      a.classList.toggle('is-active', activeLink);
      if (activeLink) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  };

  const openDrawer = () => {
    drawerWrap.hidden = false;
    lockScroll();
    requestAnimationFrame(() => drawerWrap.classList.add('is-open'));
    qs('[data-drawer-open]', root).setAttribute('aria-expanded', 'true');
    setTimeout(() => qs('[data-drawer-close]', root)?.focus(), 50);
  };
  const closeDrawer = () => {
    if (drawerWrap.hidden) return;
    drawerWrap.classList.remove('is-open');
    qs('[data-drawer-open]', root).setAttribute('aria-expanded', 'false');
    setTimeout(() => {
      drawerWrap.hidden = true;
      unlockScroll();
    }, 220);
  };

  on(root, 'click', '[data-drawer-open]', openDrawer);
  on(root, 'click', '[data-drawer-close]', closeDrawer);
  on(root, 'click', '.drawer-link', () => closeDrawer());
  on(root, 'click', '.drawer-cta a', () => closeDrawer());
  drawerWrap.addEventListener('click', (e) => { if (e.target === drawerWrap) closeDrawer(); });

  on(root, 'click', '[data-dropdown-toggle]', (e, btn) => {
    const dd = btn.closest('[data-dropdown]');
    const panel = qs('.dropdown-panel', dd);
    const open = panel.hidden;
    closeDropdowns(dd);
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  });
  on(root, 'click', '.menu-item, .notif', () => closeDropdowns());
  on(root, 'click', '[data-notif]', (e, a) => markRead(a.dataset.notif));
  on(root, 'click', '[data-mark-all]', () => {
    const user = currentUser();
    if (user) markAllRead(user.id);
  });
  on(root, 'click', '[data-logout]', () => {
    closeDropdowns();
    closeDrawer();
    logOut();
    toast({ title: 'You’ve been logged out', tone: 'info' });
    navigate('/');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-dropdown]')) closeDropdowns();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDropdowns();
      closeDrawer();
    }
  });

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  bus.on(EVT.AUTH, refreshUser);
  bus.on(EVT.NOTIFY, () => {
    const user = currentUser();
    if (!user) return;
    const dd = qs('[data-dropdown="notifications"]', root);
    const wasOpen = dd && !qs('.dropdown-panel', dd).hidden;
    refreshUser();
    if (wasOpen) {
      const ndd = qs('[data-dropdown="notifications"]', root);
      qs('.dropdown-panel', ndd).hidden = false;
      qs('[data-dropdown-toggle]', ndd).setAttribute('aria-expanded', 'true');
    }
  });
  bus.on(EVT.ROUTE, () => {
    setActive();
    closeDropdowns();
  });
  setActive();
}

export { raw };
