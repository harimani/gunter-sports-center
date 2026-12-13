/** Booking presentation shared by account pages: cards, receipt, cancel & refund flow. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { money, dateMed, dateLong, timeRange, duration as fmtDuration, dayNum, monthShort, weekdayShort, dateTime, dateOnly, time12 } from '../lib/format.js';
import { badge, brandMark } from './components.js';
import { openModal } from './modal.js';
import { toast } from './toast.js';
import { setBusy } from '../lib/dom.js';
import { facility, fullAddress } from '../config/facility.js';
import { cancellationPolicy, refundDestinations } from '../config/policies.js';
import { cancelPreview, cancelBooking, freeCancelDeadline } from '../services/bookings.js';
import { BRAND_LABEL } from '../services/payments.js';
import { getType } from '../config/catalog.js';
import { fullName } from '../services/auth.js';

export function dateBadge(date, { tone = '' } = {}) {
  return html`<div class="${cx('date-badge', tone && `is-${tone}`)}" aria-hidden="true">
    <span class="db-month">${monthShort(date)}</span><span class="db-day">${dayNum(date)}</span><span class="db-wd">${weekdayShort(date)}</span>
  </div>`;
}

export function addOnChips(b) {
  const type = b.type || getType(b.typeId);
  if (!b.addOns?.length) return '';
  return html`<span class="chips">${b.addOns.map((a) => {
    const def = type.addOns.find((x) => x.id === a.id);
    return html`<span class="chip chip-soft">${icon(def?.icon || 'plus', { size: 13 })}${def?.name || a.id}${a.qty > 1 ? ` ×${a.qty}` : ''}</span>`;
  })}</span>`;
}

export function bookingCard(b) {
  const tone = { upcoming: '', 'in-progress': 'live', completed: 'muted', cancelled: 'muted', 'cancelled-facility': 'muted' }[b.statusKey];
  return html`<article class="${cx('booking-card', `is-${b.statusKey}`)}">
    ${dateBadge(b.date, { tone })}
    <div class="bc-main">
      <div class="bc-top">
        <h3 class="bc-title"><a href="#/booking/${b.id}">${b.resource.name}</a><span class="bc-type">${b.type.shortName}</span></h3>
        ${badge(b.statusMeta.label, b.statusMeta.tone)}
      </div>
      <p class="bc-meta">
        <span>${icon('clock', { size: 15 })}${timeRange(b.start, b.end)}</span>
        <span>${icon('timer', { size: 15 })}${fmtDuration(b.durationMin)}</span>
        <span>${icon('users', { size: 15 })}${b.players}</span>
      </p>
      ${addOnChips(b)}
      ${b.statusKey.startsWith('cancelled') && b.cancellation ? html`<p class="bc-refund">${icon('undo', { size: 14 })}${b.cancellation.refundAmount ? `Refunded ${money(b.cancellation.refundAmount)}${b.cancellation.toCredit && !b.cancellation.toCard ? ' as GSC credit' : ''}` : 'No refund (inside 6 hours)'}</p>` : ''}
    </div>
    <div class="bc-side">
      <strong class="bc-price">${money(b.price.total)}</strong>
      <small class="bc-code">${b.code}</small>
      <a class="btn btn-secondary btn-sm" href="#/booking/${b.id}">${b.statusKey === 'upcoming' ? 'Manage' : 'Details'}${icon('chevron-right', { size: 16 })}</a>
    </div>
  </article>`;
}

export function policyLine(b) {
  const deadline = freeCancelDeadline(b);
  if (deadline.passed) return 'Inside 24 hours: partial or no refund applies';
  return `Free cancellation until ${dateMed(deadline.date)}, ${time12(deadline.minutes)}`;
}

/* ---------------- Receipt ---------------- */
export function openReceipt(b, user) {
  const p = b.payment;
  const c = b.cancellation;
  openModal({
    title: 'Receipt',
    size: 'md',
    className: 'is-receipt',
    body: String(html`<div class="receipt" id="receipt">
      <div class="receipt-head">
        <img src="assets/img/brand/logo-sm.png" alt="" width="52" height="48">
        <div><strong>${facility.name}</strong><small>${fullAddress()} · ${facility.phone}</small></div>
        <span class="receipt-test">TEST MODE</span>
      </div>
      <div class="receipt-grid">
        <div><small>Receipt #</small><b>${p.receiptNumber || '—'}</b></div>
        <div><small>Date paid</small><b>${dateTime(p.paidAt)}</b></div>
        <div><small>Booking</small><b>${b.code}</b></div>
        <div><small>Billed to</small><b>${fullName(user)}</b><span>${user.email}</span></div>
      </div>
      <div class="receipt-item">
        <b>${b.resource.name} · ${b.type.name}</b>
        <span>${dateLong(b.date)} · ${timeRange(b.start, b.end)} (${fmtDuration(b.durationMin)}) · ${b.players} player${b.players === 1 ? '' : 's'}</span>
      </div>
      <dl class="price-rows">
        ${b.price.lines.map((l) => html`<div class="price-row"><dt><span>${l.label}</span><small>${l.detail}</small></dt><dd>${money(l.amount)}</dd></div>`)}
        ${b.price.discount ? html`<div class="price-row is-discount"><dt><span>Promo ${b.price.promoCode}</span></dt><dd>−${money(b.price.discount)}</dd></div>` : ''}
        <div class="price-row is-muted"><dt><span>Sales tax (8.25%)</span></dt><dd>${money(b.price.tax)}</dd></div>
        <div class="price-row is-muted"><dt><span>Booking fee</span></dt><dd>${money(b.price.fee)}</dd></div>
        <div class="price-row is-total"><dt><span>Total paid</span></dt><dd>${money(b.price.total)}</dd></div>
      </dl>
      <div class="receipt-pay">
        ${p.cardAmount ? html`<div>${brandMark(p.brand, { width: 34 })}<span>${BRAND_LABEL[p.brand]} •••• ${p.last4}</span><b>${money(p.cardAmount)}</b></div>` : ''}
        ${p.creditAmount ? html`<div>${brandMark('credit', { width: 34 })}<span>GSC credit</span><b>${money(p.creditAmount)}</b></div>` : ''}
      </div>
      ${c ? html`<div class="receipt-refund">
        <b>${icon('undo', { size: 16 })} ${c.by === 'facility' ? 'Cancelled by GSC' : 'Cancelled'} · ${dateTime(c.at)}</b>
        ${c.toCard ? html`<div><span>Refund to ${BRAND_LABEL[p.brand]} •••• ${p.last4}</span><b>−${money(c.toCard)}</b></div>` : ''}
        ${c.toCredit ? html`<div><span>Refund as GSC credit</span><b>−${money(c.toCredit)}</b></div>` : ''}
        ${!c.refundAmount ? html`<div><span>No refund under the cancellation policy</span><b>${money(0)}</b></div>` : ''}
      </div>` : ''}
      <p class="receipt-foot">${facility.legalName} · Prototype receipt: no real payment was processed.</p>
    </div>`),
    footer: `<button type="button" class="btn btn-ghost" data-modal-close>Close</button><button type="button" class="btn btn-secondary" data-print>${icon('printer', { size: 18 })}<span>Print</span></button>`,
    onMount(root) {
      root.querySelector('[data-print]').addEventListener('click', () => {
        document.documentElement.classList.add('is-printing');
        window.print();
        setTimeout(() => document.documentElement.classList.remove('is-printing'), 500);
      });
    },
  });
}

/* ---------------- Cancel & refund ---------------- */
export function openCancelFlow(b, user, { onDone } = {}) {
  const pv = cancelPreview(b);
  if (!pv.allowed) {
    toast({ title: 'Can’t cancel this booking', message: pv.reason, tone: 'warning' });
    return;
  }
  const tiers = cancellationPolicy.tiers;
  const hrs = pv.hoursBefore;
  const hoursLabel = hrs >= 48 ? `${Math.floor(hrs / 24)} days` : hrs >= 1 ? `${Math.floor(hrs)} hours` : `${Math.max(1, Math.round(hrs * 60))} minutes`;
  const card = b.payment.cardAmount > 0;
  const tone = pv.percent === 100 ? 'success' : pv.percent > 0 ? 'warning' : 'danger';

  openModal({
    title: 'Cancel this booking?',
    subtitle: `${b.resource.name} · ${dateMed(b.date)} · ${timeRange(b.start, b.end)}`,
    size: 'md',
    body: String(html`<form class="cancel-flow" data-cancel-form novalidate>
      <div class="${cx('policy-callout', `tone-${tone}`)}">
        ${icon(pv.percent === 100 ? 'check-circle' : pv.percent > 0 ? 'alert' : 'x-circle', { size: 22 })}
        <div><b>${pv.tier.label}</b><span>You’re cancelling ${hoursLabel} before the session (${pv.tier.when.toLowerCase()}).</span></div>
      </div>
      <ol class="tier-track" aria-label="Cancellation policy">
        ${tiers.map((t) => html`<li class="${cx(t === pv.tier && 'is-current')}"><b>${t.percent}%</b><span>${t.when.replace(' before start', '')}</span></li>`)}
      </ol>
      <dl class="price-rows refund-rows">
        <div class="price-row"><dt><span>Amount paid</span></dt><dd>${money(pv.paid)}</dd></div>
        ${pv.percent > 0 && pv.feeKept ? html`<div class="price-row is-muted"><dt><span>Booking fee (non-refundable)</span></dt><dd>−${money(pv.feeKept)}</dd></div>` : ''}
        ${pv.percent > 0 && pv.percent < 100 ? html`<div class="price-row is-muted"><dt><span>Late-cancellation charge (${100 - pv.percent}%)</span></dt><dd>−${money(pv.paid - pv.feeKept - pv.refund)}</dd></div>` : ''}
        <div class="price-row is-total"><dt><span>Your refund</span></dt><dd>${money(pv.refund)}</dd></div>
      </dl>
      ${pv.refund > 0 ? html`<fieldset class="dest">
        <legend class="label">Refund to</legend>
        ${refundDestinations.map((d, i) => html`<label class="radio-card">
          <input type="radio" name="destination" value="${d.id}"${raw(i === 0 ? ' checked' : '')}>
          <span class="radio-card-body">
            <span class="rc-icon">${d.id === 'original' && card ? brandMark(b.payment.brand, { width: 34 }) : icon(d.icon, { size: 20 })}</span>
            <span class="rc-text"><b>${d.id === 'original' ? (card ? `${BRAND_LABEL[b.payment.brand]} •••• ${b.payment.last4}` : 'GSC credit (how you paid)') : d.label}</b><small>${d.id === 'original' && !card ? 'Returned instantly.' : d.hint}</small></span>
            <span class="rc-tick">${icon('check', { size: 14 })}</span>
          </span>
        </label>`)}
        ${b.payment.creditAmount && card ? html`<p class="hint">You paid ${money(b.payment.creditAmount)} with GSC credit. That part always returns as credit.</p>` : ''}
      </fieldset>` : html`<p class="note-box">${icon('info', { size: 16 })}<span>Cancelling still frees the lane for other players, but no refund is due under the policy.</span></p>`}
      <div class="field">
        <label class="label" for="cancel-reason">Reason <span class="optional">Optional</span></label>
        <div class="input-wrap select-wrap">
          <select class="input" id="cancel-reason" name="reason">
            <option value="">Select a reason…</option>
            <option>Schedule change</option><option>Weather concerns</option><option>Injury or illness</option><option>Booked by mistake</option><option>Other</option>
          </select>${icon('chevron-down', { size: 18, className: 'select-caret' })}
        </div>
      </div>
    </form>`),
    footer: `<button type="button" class="btn btn-ghost" data-modal-close>Keep booking</button>
      <button type="button" class="btn btn-danger" data-confirm-cancel>${icon('calendar-x', { size: 18 })}<span>${pv.refund > 0 ? `Cancel & refund ${money(pv.refund)}` : 'Cancel without refund'}</span></button>`,
    onMount(root, api) {
      const btn = root.querySelector('[data-confirm-cancel]');
      btn.addEventListener('click', async () => {
        const form = root.querySelector('[data-cancel-form]');
        const destination = form.querySelector('[name="destination"]:checked')?.value || 'original';
        const reason = form.querySelector('[name="reason"]').value;
        setBusy(btn, true, 'Processing refund…');
        try {
          const updated = await cancelBooking(b.id, { userId: user.id, destination, reason });
          api.close();
          const c = updated.cancellation;
          toast({
            title: 'Booking cancelled',
            message: c.refundAmount
              ? c.toCard
                ? `${money(c.toCard)} is on its way to your card${c.toCredit ? ` and ${money(c.toCredit)} was added as GSC credit` : ''}.`
                : `${money(c.toCredit)} was added to your GSC credit.`
              : 'The lane has been released.',
            tone: 'success',
          });
          onDone?.(updated);
        } catch (err) {
          setBusy(btn, false);
          toast({ title: 'Couldn’t cancel', message: err.message, tone: 'error' });
        }
      });
    },
  });
}

export function formatRefundStatus(c, payment) {
  if (!c) return '';
  const parts = [];
  if (c.toCard) parts.push(`${money(c.toCard)} to ${BRAND_LABEL[payment.brand]} •••• ${payment.last4}${c.expectedAt ? ` · arrives by ${dateMed(c.expectedAt)}` : ''}`);
  if (c.toCredit) parts.push(`${money(c.toCredit)} as GSC credit`);
  return parts.join(' and ');
}

export { dateOnly };
