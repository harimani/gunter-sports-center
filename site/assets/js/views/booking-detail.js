/** Booking detail + post-payment confirmation (?confirmed=1). */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, downloadText, copyText } from '../lib/dom.js';
import { bus, EVT } from '../lib/bus.js';
import { facility, fullAddress } from '../config/facility.js';
import { money, dateLong, dateMed, timeRange, duration as fmtDuration, dateTime, time12, untilLabel } from '../lib/format.js';
import { today } from '../lib/time.js';
import { getBooking, cancelPreview, freeCancelDeadline, rebookParams, describeSlot } from '../services/bookings.js';
import { bookingICS, googleCalendarUrl } from '../services/calendar.js';
import { currentUser } from '../services/auth.js';
import { BRAND_LABEL } from '../services/payments.js';
import { pageHero, badge, brandMark, emptyState } from '../ui/components.js';
import { addOnChips, openReceipt, openCancelFlow, policyLine } from '../ui/booking-ui.js';
import { renderQR } from '../ui/qr.js';
import { toast } from '../ui/toast.js';
import { buildHash, navigate } from '../lib/router.js';

function refundTimeline(b) {
  const c = b.cancellation;
  if (!c) return '';
  const cardPending = c.toCard && c.expectedAt && c.expectedAt > today();
  const steps = [
    { done: true, title: c.by === 'facility' ? 'Cancelled by GSC' : 'You cancelled', text: `${dateTime(c.at)}${c.reason ? ` · ${c.reason}` : ''}` },
    {
      done: true,
      title: c.refundAmount ? `Refund issued · ${money(c.refundAmount)}` : 'No refund due',
      text: c.refundAmount ? `${c.percent}% of eligible amount${c.feeKept ? ` · ${money(c.feeKept)} booking fee kept` : ''}` : 'Cancelled inside 6 hours of the start time.',
    },
  ];
  if (c.toCredit) steps.push({ done: true, title: `${money(c.toCredit)} added to GSC credit`, text: 'Available now for your next booking.' });
  if (c.toCard) {
    steps.push({
      done: !cardPending,
      title: cardPending ? `${money(c.toCard)} on its way to ${BRAND_LABEL[b.payment.brand]} •••• ${b.payment.last4}` : `${money(c.toCard)} returned to ${BRAND_LABEL[b.payment.brand]} •••• ${b.payment.last4}`,
      text: cardPending ? `Expected by ${dateMed(c.expectedAt)} (5–10 business days, depending on your bank).` : 'Completed.',
    });
  }
  return html`<section class="detail-card">
    <h2 class="detail-title">${icon('undo', { size: 20 })}Cancellation & refund</h2>
    <ol class="timeline">${steps.map((s) => html`<li class="${cx(s.done ? 'is-done' : 'is-pending')}"><span class="tl-dot">${icon(s.done ? 'check' : 'clock', { size: 14 })}</span><div><b>${s.title}</b><small>${s.text}</small></div></li>`)}</ol>
  </section>`;
}

export const bookingDetailView = {
  title: 'Booking',
  render(ctx) {
    const b = getBooking(ctx.params.id);
    const user = ctx.user;
    if (!b || b.userId !== user.id) {
      return html`<section class="container section">${emptyState({ iconName: 'calendar-x', title: 'Booking not found', text: 'It may belong to another account.', action: html`<a class="btn btn-primary" href="#/account/bookings">My bookings</a>` })}</section>`;
    }
    const confirmed = ctx.query.confirmed === '1';
    const upcoming = b.statusKey === 'upcoming';
    const cancelled = b.statusKey.startsWith('cancelled');
    const preview = upcoming ? cancelPreview(b) : null;
    const p = b.payment;
    const rebook = rebookParams(b);

    const header = confirmed
      ? html`<section class="confirm-hero">
          <div class="container">
            <ol class="stepper stepper-light" aria-label="Booking steps">
              <li class="is-done"><span>${icon('check', { size: 14 })}</span>Choose a slot</li>
              <li class="is-done"><span>${icon('check', { size: 14 })}</span>Details & payment</li>
              <li class="is-done is-current"><span>${icon('check', { size: 14 })}</span>Confirmed</li>
            </ol>
            <div class="confirm-head">
              <span class="confirm-check">${icon('check', { size: 40 })}</span>
              <div>
                <h1>You’re booked, ${user.firstName}!</h1>
                <p>${b.resource.name} · ${dateLong(b.date)} · ${timeRange(b.start, b.end)}. A confirmation was sent to <b>${user.email}</b>.</p>
              </div>
            </div>
            <div class="confetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => raw(`<i style="--i:${i}"></i>`))}</div>
          </div>
        </section>`
      : pageHero({
          compact: true,
          crumbs: [{ href: '#/account', label: 'Account' }, { href: '#/account/bookings', label: 'My bookings' }, { label: b.code }],
          title: `${b.resource.name} · ${dateMed(b.date)}`,
          text: `${timeRange(b.start, b.end)} · ${b.type.name}`,
        });

    return html`${header}
    <section class="container detail-layout">
      <div class="detail-main">
        <article class="${cx('pass', cancelled && 'is-cancelled')}">
          <div class="pass-main">
            <div class="pass-top">
              <img src="assets/img/brand/logo-sm.png" alt="" width="40" height="37">
              <div><small>Booking</small><b class="mono">${b.code}</b></div>
              ${badge(b.statusMeta.label, b.statusMeta.tone)}
            </div>
            <h2 class="pass-title">${b.resource.name}<span>${b.type.name}</span></h2>
            <dl class="pass-facts">
              <div><dt>Date</dt><dd>${dateLong(b.date)}</dd></div>
              <div><dt>Time</dt><dd>${timeRange(b.start, b.end)} <small>${facility.tzLabel}</small></dd></div>
              <div><dt>Duration</dt><dd>${fmtDuration(b.durationMin)}</dd></div>
              <div><dt>Players</dt><dd>${b.players}</dd></div>
            </dl>
            ${addOnChips(b)}
            ${b.notes ? html`<p class="pass-notes">${icon('message', { size: 15 })}${b.notes}</p>` : ''}
          </div>
          <div class="pass-side">
            ${cancelled
              ? html`<div class="pass-void">${icon('calendar-x', { size: 36 })}<b>Cancelled</b></div>`
              : html`<div class="qr" data-qr aria-label="Check-in QR code for booking ${b.code}"><span class="qr-loading"></span></div>
                 <small>${upcoming ? `${untilLabel(b.date)} · show at check-in` : 'Check-in pass'}</small>`}
          </div>
        </article>

        ${!cancelled ? html`<div class="action-row">
          <div class="dropdown" data-cal-dd>
            <button type="button" class="btn btn-secondary" data-cal-toggle aria-expanded="false">${icon('calendar-plus', { size: 18 })}<span>Add to calendar</span>${icon('chevron-down', { size: 16 })}</button>
            <div class="dropdown-panel cal-panel" hidden>
              <button type="button" class="menu-item" data-ics>${icon('download', { size: 18 })}<span>Apple / Outlook (.ics)</span></button>
              <a class="menu-item" href="${googleCalendarUrl(b)}" target="_blank" rel="noopener">${icon('external', { size: 18 })}<span>Google Calendar</span></a>
            </div>
          </div>
          <a class="btn btn-secondary" href="${facility.links.directions}" target="_blank" rel="noopener">${icon('navigation', { size: 18 })}<span>Directions</span></a>
          <button type="button" class="btn btn-secondary" data-copy="${b.code}">${icon('copy', { size: 18 })}<span>Copy code</span></button>
        </div>` : ''}

        ${upcoming ? html`<section class="detail-card manage-card">
          <div>
            <h2 class="detail-title">${icon('sliders', { size: 20 })}Manage booking</h2>
            <p class="detail-text">${policyLine(b)}. ${preview.refund
              ? html`Cancel now and get <b>${money(preview.refund)} back</b> (${preview.tier.label.toLowerCase()}${preview.feeKept ? ', booking fee kept' : ''}).`
              : html`Cancelling now isn’t refundable (${preview.tier.when.toLowerCase()}), but it frees the lane for other players.`}</p>
          </div>
          <div class="manage-actions">
            <button type="button" class="btn btn-danger-outline" data-cancel>${icon('calendar-x', { size: 18 })}<span>Cancel booking</span></button>
            <a class="btn btn-ghost" href="${buildHash('/book', { type: rebook.type, duration: rebook.duration, players: rebook.players })}">Book another</a>
          </div>
        </section>` : ''}

        ${refundTimeline(b)}

        <section class="detail-card">
          <div class="detail-title-row">
            <h2 class="detail-title">${icon('receipt', { size: 20 })}Payment</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-receipt>${icon('printer', { size: 16 })}<span>Receipt</span></button>
          </div>
          <dl class="price-rows">
            ${b.price.lines.map((l) => html`<div class="price-row"><dt><span>${l.label}</span><small>${l.detail}</small></dt><dd>${money(l.amount)}</dd></div>`)}
            ${b.price.discount ? html`<div class="price-row is-discount"><dt><span>Promo ${b.price.promoCode}</span></dt><dd>−${money(b.price.discount)}</dd></div>` : ''}
            <div class="price-row is-muted"><dt><span>Sales tax (8.25%)</span></dt><dd>${money(b.price.tax)}</dd></div>
            <div class="price-row is-muted"><dt><span>Booking fee</span></dt><dd>${money(b.price.fee)}</dd></div>
            <div class="price-row is-total"><dt><span>Total paid</span></dt><dd>${money(b.price.total)}</dd></div>
          </dl>
          <div class="paid-with">
            ${p.cardAmount ? html`<div>${brandMark(p.brand, { width: 34 })}<span>${BRAND_LABEL[p.brand]} •••• ${p.last4}<small>Charged ${dateTime(p.paidAt)}${p.receiptNumber ? ` · ${p.receiptNumber}` : ''}</small></span><b>${money(p.cardAmount)}</b></div>` : ''}
            ${p.creditAmount ? html`<div>${brandMark('credit', { width: 34 })}<span>GSC credit<small>Applied ${dateTime(p.paidAt)}</small></span><b>${money(p.creditAmount)}</b></div>` : ''}
          </div>
        </section>
      </div>

      <aside class="detail-side">
        ${upcoming ? html`<section class="detail-card tips">
          <h2 class="detail-title">${icon('sparkles', { size: 20 })}Before you play</h2>
          <ul>
            <li>${icon('clock', { size: 16 })}Arrive 10 minutes early to warm up.</li>
            <li>${icon('shield-check', { size: 16 })}Helmets are required against the machine.</li>
            <li>${icon('sprout', { size: 16 })}Rubber soles or soft spikes on natural turf.</li>
            <li>${icon('rain', { size: 16 })}Rained out? We’ll notify you and refund 100%.</li>
          </ul>
        </section>` : ''}
        <section class="detail-card venue">
          <img src="assets/img/gallery/lanes-nets-cage.jpg" alt="Practice nets at Gunter Sports Center" loading="lazy">
          <div>
            <h2 class="detail-title">${facility.name}</h2>
            <p class="detail-text">${fullAddress()}</p>
            <p class="venue-links"><a href="${facility.links.directions}" target="_blank" rel="noopener">${icon('navigation', { size: 15 })}Directions</a><a href="tel:${facility.phoneE164}">${icon('phone', { size: 15 })}${facility.phone}</a></p>
          </div>
        </section>
        ${confirmed ? html`<a class="btn btn-primary btn-block" href="#/account/bookings">${icon('calendar-check', { size: 18 })}<span>View all my bookings</span></a>` : ''}
      </aside>
    </section>`;
  },

  mount(root, ctx) {
    const b = getBooking(ctx.params.id);
    if (!b || b.userId !== ctx.user.id) return null;
    renderQR(qs('[data-qr]', root), `${b.code}|${b.id}|${b.date}|${b.start}`);

    const rerender = () => navigate(`/booking/${b.id}`, { replace: true });

    const offs = [
      on(root, 'click', '[data-receipt]', () => openReceipt(getBooking(b.id), currentUser())),
      on(root, 'click', '[data-cancel]', () => openCancelFlow(getBooking(b.id), currentUser(), { onDone: rerender })),
      on(root, 'click', '[data-ics]', () => {
        downloadText(`gsc-${b.code}.ics`, bookingICS(getBooking(b.id)), 'text/calendar');
        toast({ title: 'Calendar file downloaded', message: 'Open it to add the session to your calendar.', tone: 'success', duration: 3000 });
      }),
      on(root, 'click', '[data-cal-toggle]', (e, btn) => {
        const panel = qs('.cal-panel', root);
        panel.hidden = !panel.hidden;
        btn.setAttribute('aria-expanded', String(!panel.hidden));
      }),
      on(root, 'click', '[data-copy]', async (e, btn) => {
        const ok = await copyText(btn.dataset.copy);
        toast({ title: ok ? 'Booking code copied' : 'Copy failed', message: ok ? btn.dataset.copy : 'Select and copy it manually.', tone: ok ? 'success' : 'error', duration: 2500 });
      }),
    ];
    const outside = (e) => {
      if (!e.target.closest('[data-cal-dd]')) {
        const panel = qs('.cal-panel', root);
        if (panel) panel.hidden = true;
      }
    };
    document.addEventListener('click', outside);
    const offData = bus.on(EVT.DATA, (evt) => {
      if (evt?.op === 'external') rerender();
    });
    return () => {
      offs.forEach((off) => off());
      document.removeEventListener('click', outside);
      offData();
    };
  },
};

export { describeSlot, freeCancelDeadline, time12 };
