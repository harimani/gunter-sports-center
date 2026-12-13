/** Account layout, dashboard overview and My bookings. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on } from '../lib/dom.js';
import { bus, EVT } from '../lib/bus.js';
import { money, dateMed, dateOnly, timeRange, untilLabel, relativeTime, duration as fmtDuration } from '../lib/format.js';
import { fullName, hasCurrentWaiver, currentUser } from '../services/auth.js';
import { groupBookings, listBookings } from '../services/bookings.js';
import { walletBalance, listMethods } from '../services/payments.js';
import { listNotifications, unreadCount } from '../services/notifications.js';
import { avatar, emptyState, badge } from '../ui/components.js';
import { bookingCard, dateBadge, addOnChips } from '../ui/booking-ui.js';
import { navigate, render as rerender } from '../lib/router.js';

const NAV = [
  { href: '#/account', path: '/account', label: 'Overview', icon: 'home' },
  { href: '#/account/bookings', path: '/account/bookings', label: 'My bookings', icon: 'calendar-check', count: (u) => groupBookings(u.id).upcoming.length },
  { href: '#/account/payments', path: '/account/payments', label: 'Payment methods', icon: 'credit-card' },
  { href: '#/account/billing', path: '/account/billing', label: 'Billing history', icon: 'receipt' },
  { href: '#/account/profile', path: '/account/profile', label: 'Profile', icon: 'user' },
  { href: '#/account/security', path: '/account/security', label: 'Security', icon: 'lock' },
  { href: '#/account/notifications', path: '/account/notifications', label: 'Notifications', icon: 'bell', count: (u) => unreadCount(u.id) },
];

export function accountLayout(ctx, content) {
  const user = currentUser() || ctx.user;
  const path = ctx.path.startsWith('/booking') ? '/account/bookings' : ctx.path;
  return html`
    <section class="account-hero">
      <div class="container account-hero-inner">
        ${avatar(user, { size: 64, className: 'avatar-ring' })}
        <div>
          <p class="eyebrow eyebrow-light">My account</p>
          <h1 class="account-name">${fullName(user)}</h1>
          <p class="account-meta">${user.email} · Member since ${dateOnly(user.createdAt)}</p>
        </div>
        <a class="btn btn-primary hide-sm" href="#/book">${icon('calendar', { size: 18 })}<span>Book a lane</span></a>
      </div>
    </section>
    <div class="container account-layout">
      <nav class="account-nav" aria-label="Account">
        ${NAV.map((n) => {
          const count = n.count?.(user) || 0;
          const active = path === n.path;
          return html`<a href="${n.href}" class="${cx('account-link', active && 'is-active')}"${raw(active ? ' aria-current="page"' : '')}>${icon(n.icon, { size: 18 })}<span>${n.label}</span>${count ? html`<span class="count">${count}</span>` : ''}</a>`;
        })}
      </nav>
      <div class="account-content">${raw(String(content))}</div>
    </div>`;
}

function completeness(user) {
  const items = [
    { done: Boolean(user.phone), label: 'Mobile number', href: '#/account/profile' },
    { done: Boolean(user.player?.role && user.player?.level), label: 'Player profile', href: '#/account/profile' },
    { done: Boolean(user.emergencyContact?.name && user.emergencyContact?.phone), label: 'Emergency contact', href: '#/account/profile' },
    { done: listMethods(user.id).length > 0, label: 'Saved card', href: '#/account/payments' },
    { done: hasCurrentWaiver(user), label: 'Facility waiver', href: '#/account/security' },
  ];
  const pct = Math.round((items.filter((i) => i.done).length / items.length) * 100);
  return { items, pct };
}

export const accountOverviewView = {
  title: 'My account',
  render(ctx) {
    const user = currentUser();
    const groups = groupBookings(user.id);
    const next = groups.upcoming[0];
    const hoursPlayed = groups.past.reduce((h, b) => h + b.durationMin / 60, 0);
    const credit = walletBalance(user.id);
    const cards = listMethods(user.id).length;
    const notes = listNotifications(user.id).slice(0, 5);
    const prog = completeness(user);
    const welcome = ctx.query.welcome === '1';

    return html`
      ${welcome ? html`<div class="notice notice-success welcome-notice">${icon('sparkles', { size: 20 })}<div><b>Welcome to GSC, ${user.firstName}!</b><span>Your account is ready. Book your first lane, or save a card for one-tap checkout.</span></div><a class="btn btn-primary btn-sm" href="#/book">Book a lane</a></div>` : ''}

      <div class="overview-grid">
        <section class="next-card">
          ${next
            ? html`<div class="next-head"><span class="eyebrow eyebrow-light">${icon('calendar-check', { size: 16 })}Next session · ${untilLabel(next.date)}</span>${badge(next.statusMeta.label, 'success')}</div>
              <div class="next-body">
                ${dateBadge(next.date, { tone: 'light' })}
                <div>
                  <h2>${next.resource.name}<span> · ${next.type.shortName}</span></h2>
                  <p>${timeRange(next.start, next.end)} · ${fmtDuration(next.durationMin)} · ${next.players} players</p>
                  ${addOnChips(next)}
                </div>
              </div>
              <div class="next-actions"><a class="btn btn-primary" href="#/booking/${next.id}">${icon('qr', { size: 18 })}<span>View pass</span></a><a class="btn btn-outline-light" href="#/account/bookings">All bookings</a></div>`
            : html`<div class="next-empty">${icon('calendar-plus', { size: 30 })}<div><h2>No upcoming sessions</h2><p>Lanes are open this week. Grab a slot before the weekend fills up.</p></div><a class="btn btn-primary" href="#/book">Book a lane</a></div>`}
        </section>

        <section class="tiles">
          <a class="tile" href="#/account/bookings"><span class="tile-icon">${icon('calendar-check', { size: 20 })}</span><b>${groups.upcoming.length}</b><small>Upcoming</small></a>
          <a class="tile" href="#/account/bookings?tab=past"><span class="tile-icon">${icon('activity', { size: 20 })}</span><b>${hoursPlayed % 1 ? hoursPlayed.toFixed(1) : hoursPlayed}</b><small>Hours played</small></a>
          <a class="tile" href="#/account/payments"><span class="tile-icon">${icon('wallet', { size: 20 })}</span><b>${money(credit)}</b><small>GSC credit</small></a>
          <a class="tile" href="#/account/payments"><span class="tile-icon">${icon('credit-card', { size: 20 })}</span><b>${cards}</b><small>Saved card${cards === 1 ? '' : 's'}</small></a>
        </section>
      </div>

      <div class="overview-cols">
        <section class="panel">
          <div class="panel-head"><h2>Recent activity</h2><a class="link" href="#/account/notifications">See all</a></div>
          ${notes.length
            ? html`<ul class="activity">${notes.map((n) => html`<li class="${cx(!n.read && 'is-unread')}"><a href="${n.link || '#/account'}"><span class="${cx('notif-icon', `k-${n.kind}`)}">${icon({ booking: 'calendar-check', cancel: 'calendar-x', weather: 'rain', reminder: 'bell', welcome: 'sparkles', security: 'shield-check' }[n.kind] || 'info', { size: 16 })}</span><span><b>${n.title}</b><small>${relativeTime(n.createdAt)}</small></span></a></li>`)}</ul>`
            : html`<p class="muted">No activity yet.</p>`}
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Profile strength</h2><b class="pct">${prog.pct}%</b></div>
          <div class="progress" role="progressbar" aria-valuenow="${prog.pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${prog.pct}%"></span></div>
          <ul class="checklist">${prog.items.map((i) => html`<li class="${cx(i.done && 'is-done')}"><span class="cl-dot">${icon(i.done ? 'check' : 'plus', { size: 13 })}</span>${i.done ? html`<span>${i.label}</span>` : html`<a href="${i.href}">${i.label}</a>`}</li>`)}</ul>
          <div class="quick-actions">
            <a class="qa" href="#/book">${icon('calendar-plus', { size: 18 })}Book a lane</a>
            <a class="qa" href="#/account/payments?add=1">${icon('credit-card', { size: 18 })}Add a card</a>
            <a class="qa" href="#/account/profile">${icon('pencil', { size: 18 })}Edit profile</a>
          </div>
        </section>
      </div>`;
  },
  mount() {
    const off = bus.on(EVT.DATA, (e) => {
      if (e?.op === 'external') rerender();
    });
    return off;
  },
};

const TABS = [
  { id: 'upcoming', label: 'Upcoming', iconName: 'calendar-check', empty: { title: 'No upcoming sessions', text: 'Book a lane and it will show up here with your check-in pass.' } },
  { id: 'past', label: 'Past', iconName: 'activity', empty: { title: 'No past sessions yet', text: 'Completed sessions and receipts will appear here.' } },
  { id: 'cancelled', label: 'Cancelled', iconName: 'calendar-x', empty: { title: 'Nothing cancelled', text: 'Cancelled bookings and their refunds will appear here.' } },
];

export const myBookingsView = {
  title: 'My bookings',
  render(ctx) {
    const user = currentUser();
    const groups = groupBookings(user.id);
    const tab = TABS.find((t) => t.id === ctx.query.tab) || TABS[0];
    const list = groups[tab.id];
    const totalSpent = listBookings(user.id).reduce((sum, b) => sum + b.price.total - (b.cancellation?.refundAmount || 0), 0);
    return html`
      <div class="content-head">
        <div><h2 class="content-title">My bookings</h2><p class="content-sub">${groups.upcoming.length} upcoming · ${money(totalSpent)} spent after refunds</p></div>
        <a class="btn btn-primary" href="#/book">${icon('plus', { size: 18 })}<span>New booking</span></a>
      </div>
      <div class="tabs" role="tablist" aria-label="Booking status">
        ${TABS.map((t) => html`<a role="tab" href="#/account/bookings?tab=${t.id}" class="${cx('tab', t.id === tab.id && 'is-active')}" aria-selected="${t.id === tab.id}">${t.label}<span class="count">${groups[t.id].length}</span></a>`)}
      </div>
      <div class="booking-list">
        ${list.length
          ? list.map(bookingCard)
          : emptyState({ iconName: tab.iconName, title: tab.empty.title, text: tab.empty.text, action: tab.id === 'upcoming' ? html`<a class="btn btn-primary" href="#/book">Book a lane</a>` : '' })}
      </div>
      ${tab.id === 'upcoming' && list.length ? html`<p class="list-foot">${icon('info', { size: 15 })}Need to change a time? Cancel free up to 24 hours before and re-book in seconds.</p>` : ''}`;
  },
  mount() {
    const off = bus.on(EVT.DATA, (e) => {
      if (e?.op === 'external') rerender();
    });
    return off;
  },
};

export { navigate, on, dateMed };
