/** PROTOTYPE TOOLS: demo controls for stakeholders (not part of the customer site). */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, setBusy, downloadText } from '../lib/dom.js';
import { bus, EVT } from '../lib/bus.js';
import { money, dateMed, timeRange, dateTime } from '../lib/format.js';
import { db } from '../services/db.js';
import { flags } from '../services/flags.js';
import { currentUser, logIn } from '../services/auth.js';
import { DEMO, seedIfNeeded } from '../services/seed.js';
import { groupBookings, facilityCancel } from '../services/bookings.js';
import { grantCredit, walletBalance, TEST_CARDS } from '../services/payments.js';
import { gatewayEvents } from '../services/gateway.js';
import { pageHero, brandMark, toggle, badge } from '../ui/components.js';
import { confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { render as rerender } from '../lib/router.js';

const COLLECTIONS = ['users', 'paymentMethods', 'bookings', 'transactions', 'walletLedger', 'notifications', 'gatewayIntents', 'gatewayCharges', 'gatewayRefunds', 'gatewayEvents', 'waitlist', 'messages'];

function eventsHTML() {
  const events = gatewayEvents().slice(0, 30);
  if (!events.length) return html`<p class="muted">No gateway activity yet. Make a booking or add a card.</p>`;
  return html`<div class="event-log">${events.map((e) => html`<div class="${cx('ev', e.type.includes('failed') && 'is-bad', e.type.includes('refund') && 'is-refund', e.type.includes('succeeded') && 'is-ok')}">
    <span class="ev-type mono">${e.type}</span>
    <span class="ev-id mono">${e.objectId}</span>
    <span class="ev-amt">${e.amount != null ? money(e.amount) : ''}</span>
    <span class="ev-time">${dateTime(e.createdAt)}</span>
  </div>`)}</div>`;
}

export const demoView = {
  title: 'Prototype tools',
  render() {
    const user = currentUser();
    const f = flags.all();
    const upcoming = user ? groupBookings(user.id).upcoming : [];
    return html`
      ${pageHero({ compact: true, eyebrow: 'For demos & reviews', title: 'Prototype tools', text: 'Simulate real-world scenarios and inspect the mock payment gateway. Not part of the customer-facing site.', crumbs: [{ href: '#/', label: 'Home' }, { label: 'Prototype tools' }] })}
      <section class="section container demo-grid">
        <div class="panel">
          <div class="panel-head"><h2>${icon('user', { size: 18 })}Demo account</h2>${user ? badge(`Signed in as ${user.firstName}`, 'success') : badge('Signed out', 'neutral')}</div>
          <p class="muted">Seeded player with saved cards, upcoming / past / cancelled bookings and GSC credit.</p>
          <p class="mono demo-cred">${DEMO.email} · ${DEMO.password}</p>
          ${user?.email === DEMO.email ? html`<a class="btn btn-secondary btn-sm" href="#/account">Open dashboard</a>` : html`<button type="button" class="btn btn-primary btn-sm" data-demo-login>${icon('log-in', { size: 16 })}<span>Sign in as demo player</span></button>`}
        </div>

        <div class="panel">
          <div class="panel-head"><h2>${icon('layers', { size: 18 })}Framework preview</h2></div>
          ${toggle({ name: 'previewComingSoon', label: 'Preview coming-soon facilities', description: 'Makes Cricket Ground & Pickleball fully bookable (payments + refunds), driven purely by config/catalog.js.', checked: f.previewComingSoon })}
          ${toggle({ name: 'fastGateway', label: 'Fast payments', description: 'Skip simulated bank latency during demos.', checked: f.fastGateway })}
        </div>

        <div class="panel">
          <div class="panel-head"><h2>${icon('rain', { size: 18 })}Simulate a rain-out</h2></div>
          <p class="muted">GSC cancels a session → 100% refund including the booking fee, plus a notification.</p>
          ${!user ? html`<p class="muted">Sign in to see your upcoming bookings.</p>` : upcoming.length
            ? html`<ul class="demo-list">${upcoming.map((b) => html`<li><span><b>${b.resource.name}</b><small>${dateMed(b.date)} · ${timeRange(b.start, b.end)} · ${money(b.price.total)}</small></span>
                <span class="demo-actions"><button type="button" class="btn btn-secondary btn-sm" data-rainout="${b.id}" data-dest="original">Refund to card</button><button type="button" class="btn btn-ghost btn-sm" data-rainout="${b.id}" data-dest="credit">As credit</button></span></li>`)}</ul>`
            : html`<p class="muted">No upcoming bookings. <a class="link" href="#/book">Book one</a> first.</p>`}
        </div>

        <div class="panel">
          <div class="panel-head"><h2>${icon('wallet', { size: 18 })}Grant GSC credit</h2>${user ? html`<b>${money(walletBalance(user.id))}</b>` : ''}</div>
          <p class="muted">Goodwill credit, e.g. after a service issue. Appears in billing history and checkout.</p>
          <div class="demo-credit">${[500, 1000, 2500].map((c) => html`<button type="button" class="btn btn-secondary btn-sm" data-credit="${c}"${raw(user ? '' : ' disabled')}>+${money(c)}</button>`)}</div>
        </div>

        <div class="panel span-2">
          <div class="panel-head"><h2>${icon('credit-card', { size: 18 })}Test cards</h2><span class="muted">Any future expiry, any CVC & ZIP</span></div>
          <div class="test-table">${TEST_CARDS.map((c) => html`<div>${brandMark(c.brand, { width: 34 })}<span class="mono">${c.number}</span><span>${c.label}</span></div>`)}</div>
        </div>

        <div class="panel span-2">
          <div class="panel-head"><h2>${icon('activity', { size: 18 })}Gateway event log</h2><span class="muted">Stripe-style webhook events</span></div>
          <div data-events>${eventsHTML()}</div>
        </div>

        <div class="panel span-2">
          <div class="panel-head"><h2>${icon('database', { size: 18 })}Prototype data</h2><span class="muted">Stored in this browser (localStorage)</span></div>
          <div class="data-counts">${COLLECTIONS.map((c) => html`<div><b>${db.all(c).length}</b><small>${c}</small></div>`)}</div>
          <div class="form-actions start">
            <a class="btn btn-secondary btn-sm" href="tests/" target="_blank" rel="noopener">${icon('check-circle', { size: 16 })}<span>Run logic tests</span></a>
            <button type="button" class="btn btn-secondary btn-sm" data-export>${icon('download', { size: 16 })}<span>Export JSON</span></button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-reset>${icon('refresh', { size: 16 })}<span>Reset & re-seed demo data</span></button>
          </div>
        </div>
      </section>`;
  },
  mount(root) {
    const offs = [
      on(root, 'change', '.toggle-row input', (e, input) => {
        flags.set(input.name, input.checked);
        toast({ title: input.checked ? 'Enabled' : 'Disabled', message: input.closest('.toggle-row').querySelector('.toggle-label').textContent, tone: 'success', duration: 2200 });
      }),
      on(root, 'click', '[data-demo-login]', async (e, b) => {
        setBusy(b, true, 'Signing in…');
        await logIn({ email: DEMO.email, password: DEMO.password, remember: true });
        toast({ title: 'Signed in as the demo player', tone: 'success' });
        rerender();
      }),
      on(root, 'click', '[data-rainout]', async (e, b) => {
        setBusy(b, true, 'Refunding…');
        try {
          const updated = await facilityCancel(b.dataset.rainout, { destination: b.dataset.dest, reason: 'Heavy rain: lanes closed for player safety' });
          toast({ title: 'Rain-out processed', message: `${money(updated.cancellation.refundAmount)} refunded ${b.dataset.dest === 'credit' ? 'as GSC credit' : 'to the original payment'}.`, tone: 'success' });
          rerender();
        } catch (err) {
          setBusy(b, false);
          toast({ title: 'Couldn’t cancel', message: err.message, tone: 'error' });
        }
      }),
      on(root, 'click', '[data-credit]', (e, b) => {
        const u = currentUser();
        grantCredit(u.id, Number(b.dataset.credit), 'Goodwill credit from GSC');
        toast({ title: `${money(Number(b.dataset.credit))} credit added`, tone: 'success', duration: 2500 });
        rerender();
      }),
      on(root, 'click', '[data-export]', () => {
        const dump = Object.fromEntries(COLLECTIONS.map((c) => [c, db.all(c)]));
        dump.users = dump.users.map(({ passwordHash, salt, ...u }) => u);
        downloadText(`gsc-prototype-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dump, null, 2), 'application/json');
      }),
      on(root, 'click', '[data-reset]', async () => {
        const ok = await confirmDialog({ title: 'Reset all prototype data?', message: 'Accounts, bookings, cards and the gateway log in this browser are replaced with fresh demo data.', confirmLabel: 'Reset data', tone: 'danger', icon: 'refresh' });
        if (!ok) return;
        db.reset();
        db.meta.set('seedVersion', null);
        await seedIfNeeded();
        toast({ title: 'Demo data restored', tone: 'success' });
        location.hash = '#/demo';
        location.reload();
      }),
    ];
    const offData = bus.on(EVT.DATA, (evt) => {
      if (evt?.name === 'gatewayEvents') {
        const el = qs('[data-events]', root);
        if (el) el.innerHTML = String(eventsHTML());
      }
    });
    return () => {
      offs.forEach((off) => off());
      offData();
    };
  },
};
