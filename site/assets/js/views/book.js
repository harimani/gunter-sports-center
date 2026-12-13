/**
 * BOOKING PAGE: fully driven by config/catalog.js.
 * Facility type → date strip → duration / players / time of day → resource × time grid → summary.
 */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, qsa, setBusy } from '../lib/dom.js';
import { bus, EVT } from '../lib/bus.js';
import { catalog, getType, getResource, defaultTypeId } from '../config/catalog.js';
import { facility } from '../config/facility.js';
import { today, addDays, monthMatrix, toUTCDate, minutesUntil } from '../lib/time.js';
import { money, moneyShort, time12, timeRange, duration as fmtDuration, dateLong, dateMed, weekdayShort, dayNum, monthShort, monthYear, relDay } from '../lib/format.js';
import { isEmail } from '../lib/validate.js';
import { uid } from '../lib/id.js';
import { getDay, dateSummaries, isBookable, isSlotAvailable, bookingWindow, closureOn, hoursFor } from '../services/availability.js';
import { quote, addOnApplies, addOnPriceLabel } from '../services/pricing.js';
import { saveDraft, getDraft, getBookState, setBookState } from '../services/drafts.js';
import { currentUser } from '../services/auth.js';
import { db } from '../services/db.js';
import { pageHero, badge, priceRows } from '../ui/components.js';
import { openModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { navigate, setQuery } from '../lib/router.js';
import { freeCancelDeadline } from '../services/bookings.js';

const TOD = [
  { id: 'all', label: 'All day', icon: 'clock', from: 0, to: 1440 },
  { id: 'morning', label: 'Morning', icon: 'sunrise', from: 0, to: 720 },
  { id: 'afternoon', label: 'Afternoon', icon: 'sun', from: 720, to: 1020 },
  { id: 'evening', label: 'Evening', icon: 'moon', from: 1020, to: 1440 },
];

const durLabel = (type, d) => type.booking.durationLabels?.[d] || fmtDuration(d);

function parseAddOns(str = '') {
  return Object.fromEntries(
    String(str).split(',').filter(Boolean).map((pair) => {
      const [id, qty] = pair.split('.');
      return [id, Number(qty) || 1];
    }),
  );
}

export const bookView = {
  title: 'Book a session',
  render() {
    return html`
      ${pageHero({
        compact: true,
        crumbs: [{ href: '#/', label: 'Home' }, { label: 'Book' }],
        title: 'Book a session',
        text: 'Live availability for every lane. Pick a date and time, add extras, and check out securely.',
      })}
      <div class="container">
        <ol class="stepper" aria-label="Booking steps">
          <li class="is-current"><span>1</span>Choose a slot</li>
          <li><span>2</span>Details & payment</li>
          <li><span>3</span>Confirmed</li>
        </ol>
      </div>
      <section class="container book-layout" data-book>
        <div class="book-main">
          <div class="type-tabs" role="tablist" aria-label="Facility" data-type-tabs></div>
          <div data-book-body></div>
        </div>
        <aside class="book-summary" data-summary aria-label="Your selection"></aside>
      </section>`;
  },

  mount(root, ctx) {
    const q = ctx.query;
    const saved = getBookState();
    const draft = getDraft();
    const win = bookingWindow();
    const user = () => currentUser();

    const validType = (id) => (getType(id) ? id : null);
    const state = {
      typeId: validType(q.type) || validType(saved.typeId) || defaultTypeId(),
      date: null,
      duration: null,
      players: null,
      tod: saved.tod || 'all',
      selected: null,
      addOns: parseAddOns(q.addons),
      sheetOpen: false,
    };
    let type = getType(state.typeId);
    const clampDate = (d) => (d && d >= win.first && d <= win.last ? d : win.first);
    state.date = clampDate(q.date || saved.date);
    state.duration = type.booking.durations.includes(Number(q.duration)) ? Number(q.duration) : type.booking.durations.includes(saved.duration) && saved.typeId === type.id ? saved.duration : type.booking.defaultDuration;
    const pRange = type.booking.players;
    state.players = Math.min(pRange.max, Math.max(pRange.min, Number(q.players) || (saved.typeId === type.id ? saved.players : 0) || pRange.default));

    if (q.resource && q.start) {
      state.selected = { resourceId: q.resource, start: Number(q.start) };
    } else if (draft && draft.typeId === state.typeId && draft.date === state.date && !q.date) {
      state.selected = { resourceId: draft.resourceId, start: draft.start };
      state.duration = draft.duration;
      state.players = draft.players;
      state.addOns = draft.addOns || {};
    }

    const tabsEl = qs('[data-type-tabs]', root);
    const bodyEl = qs('[data-book-body]', root);
    const summaryEl = qs('[data-summary]', root);

    /* ------------ helpers ------------ */
    const persist = () => {
      setBookState({ typeId: state.typeId, date: state.date, duration: state.duration, players: state.players, tod: state.tod });
      setQuery({ type: state.typeId, date: state.date, duration: state.duration, players: state.players });
    };

    const currentDay = () => getDay(state.typeId, state.date, { duration: state.duration, userId: user()?.id });

    const validateSelection = () => {
      if (!state.selected) return;
      const ok = isSlotAvailable({ typeId: state.typeId, resourceId: state.selected.resourceId, date: state.date, start: state.selected.start, duration: state.duration }, { userId: user()?.id });
      if (!ok) state.selected = null;
    };

    /* ------------ renderers ------------ */
    const renderTabs = () => {
      tabsEl.innerHTML = String(html`${catalog.types.map((t) => {
        const soon = !isBookable(t);
        return html`<button type="button" role="tab" class="${cx('type-tab', t.id === state.typeId && 'is-active')}" aria-selected="${t.id === state.typeId}" data-type="${t.id}">
          <span class="tt-icon">${icon(t.icon, { size: 20 })}</span>
          <span class="tt-text"><b>${t.shortName}</b><small>${soon ? 'Coming soon' : t.status !== 'active' ? 'Preview' : `${t.resources.length} ${t.unitPlural.toLowerCase()} · from ${moneyShort(Math.min(t.pricing.baseRate, ...t.pricing.bands.map((b) => b.rate)))}/hr`}</small></span>
          ${soon ? html`<span class="tt-soon">Soon</span>` : ''}
        </button>`;
      })}`);
    };

    const stripHTML = () => {
      const dates = [];
      for (let d = win.first; d <= win.last; d = addDays(d, 1)) dates.push(d);
      const sums = dateSummaries(state.typeId, dates, { duration: state.duration, userId: user()?.id });
      return html`<div class="date-strip-wrap">
        <button type="button" class="strip-nav" data-strip-nav="-1" aria-label="Earlier dates">${icon('chevron-left', { size: 20 })}</button>
        <div class="date-strip" data-strip-scroller role="listbox" aria-label="Choose a date">
          ${sums.map((s, i) => {
            const level = s.closed ? 'closed' : s.openCount === 0 ? 'full' : s.openCount < 5 ? 'few' : 'many';
            const label = s.closure ? 'Closed' : s.closed ? 'Closed' : s.openCount === 0 ? 'Full' : `${s.openCount} open`;
            const showMonth = i === 0 || dayNum(s.date) === 1;
            return html`<button type="button" role="option" class="${cx('date-chip', `lvl-${level}`, s.date === state.date && 'is-active')}" aria-selected="${s.date === state.date}" data-date="${s.date}"${raw(s.closed ? ' aria-disabled="true"' : '')}>
              <span class="dc-wd">${i === 0 ? 'Today' : weekdayShort(s.date)}</span>
              <span class="dc-day">${dayNum(s.date)}</span>
              <span class="dc-mon">${showMonth ? monthShort(s.date) : raw('&nbsp;')}</span>
              <span class="dc-avail"><span class="dc-dot"></span>${label}</span>
            </button>`;
          })}
        </div>
        <button type="button" class="strip-nav" data-strip-nav="1" aria-label="Later dates">${icon('chevron-right', { size: 20 })}</button>
        <button type="button" class="btn btn-secondary btn-sm strip-cal" data-open-calendar aria-label="Open calendar">${icon('calendar', { size: 18 })}<span class="hide-sm">Calendar</span></button>
      </div>`;
    };

    const controlsHTML = () => html`<div class="book-controls">
      <div class="control">
        <span class="control-label">Duration</span>
        <div class="chip-group" role="radiogroup" aria-label="Duration">
          ${type.booking.durations.map((d) => html`<button type="button" role="radio" aria-checked="${d === state.duration}" class="${cx('choice-chip', d === state.duration && 'is-active')}" data-duration="${d}">${durLabel(type, d)}</button>`)}
        </div>
      </div>
      <div class="control">
        <span class="control-label">Players</span>
        <div class="stepper-input" role="group" aria-label="Players">
          <button type="button" class="step-btn" data-players="-1" aria-label="Fewer players"${raw(state.players <= type.booking.players.min ? ' disabled' : '')}>${icon('minus', { size: 16 })}</button>
          <output aria-live="polite">${state.players}</output>
          <button type="button" class="step-btn" data-players="1" aria-label="More players"${raw(state.players >= type.booking.players.max ? ' disabled' : '')}>${icon('plus', { size: 16 })}</button>
        </div>
      </div>
      <div class="control control-tod">
        <span class="control-label">Time of day</span>
        <div class="segmented" role="radiogroup" aria-label="Time of day">
          ${TOD.map((t) => html`<button type="button" role="radio" aria-checked="${t.id === state.tod}" class="${cx('seg', t.id === state.tod && 'is-active')}" data-tod="${t.id}">${icon(t.icon, { size: 15 })}<span>${t.label}</span></button>`)}
        </div>
      </div>
    </div>`;

    const gridHTML = () => {
      const day = currentDay();
      const head = html`<div class="day-head">
        <div><h2 class="day-title">${dateLong(state.date)}</h2>
        <p class="day-sub">${day.hours ? html`${icon('clock', { size: 15 })}Open ${time12(day.hours.open, { compact: true })} – ${time12(day.hours.close, { compact: true })} · ${facility.tzLabel}` : ''}</p></div>
        <span class="${cx('open-count', day.openCount === 0 && 'is-zero')}">${day.openCount} ${day.openCount === 1 ? 'slot' : 'slots'} open</span>
      </div>`;

      if (day.closed) {
        return html`${head}<div class="grid-empty">${icon('calendar-x', { size: 28 })}<h3>${day.closure ? `Closed · ${day.closure.reason}` : 'Closed on this day'}</h3><p>Choose another date to see open ${type.unitPlural.toLowerCase()}.</p><button type="button" class="btn btn-primary" data-next-open>Next open day${icon('arrow-right', { size: 16 })}</button></div>`;
      }
      if (day.allPast) {
        return html`${head}<div class="grid-empty">${icon('moon', { size: 28 })}<h3>That’s a wrap for today</h3><p>Online booking closes ${facility.bookingRules.leadMinutes} minutes before each session.</p><button type="button" class="btn btn-primary" data-next-open>See next open day${icon('arrow-right', { size: 16 })}</button></div>`;
      }

      const band = TOD.find((t) => t.id === state.tod);
      const times = day.times.filter((t) => t >= band.from && t < band.to);
      const sel = state.selected;
      const cols = day.resources.length;
      const bands = state.tod === 'all' ? TOD.slice(1) : [band];

      let rows = '';
      for (const b of bands) {
        const bandTimes = times.filter((t) => t >= b.from && t < b.to);
        if (!bandTimes.length) continue;
        const openInBand = day.resources.reduce((n, r) => n + r.cells.filter((c) => c.state === 'available' && c.start >= b.from && c.start < b.to).length, 0);
        if (state.tod === 'all') rows += String(html`<div class="sg-band">${icon(b.icon, { size: 15 })}<b>${b.label}</b><span>${openInBand} open</span></div>`);
        for (const t of bandTimes) {
          rows += String(html`<div class="sg-time">${time12(t, { compact: true })}</div>`);
          for (const r of day.resources) {
            const cell = r.cells.find((c) => c.start === t);
            const isSel = sel && sel.resourceId === r.resource.id && t === sel.start;
            const isCovered = sel && sel.resourceId === r.resource.id && t > sel.start && t < sel.start + state.duration;
            const label = `${r.resource.name}, ${time12(t)}`;
            if (isSel || isCovered) {
              rows += String(html`<button type="button" class="${cx('slot is-available', isSel ? 'is-selected' : 'is-covered')}" data-cell data-resource="${r.resource.id}" data-start="${isSel ? t : sel.start}" aria-pressed="true" aria-label="${label}, selected">
                ${isSel ? html`<span class="slot-price">${icon('check', { size: 14 })}${fmtDuration(state.duration)}</span><span class="slot-tag">Selected</span>` : html`<span class="slot-cont" aria-hidden="true"></span>`}
              </button>`);
            } else if (cell.state === 'available') {
              rows += String(html`<button type="button" class="${cx('slot is-available', cell.peak && 'is-peak')}" data-cell data-resource="${r.resource.id}" data-start="${t}" aria-pressed="false" aria-label="${label}, available, ${money(cell.price)} for ${fmtDuration(state.duration)}">
                <span class="slot-price">${moneyShort(cell.price)}</span><span class="slot-tag">${cell.bandLabel}</span>
              </button>`);
            } else if (cell.state === 'mine') {
              rows += String(html`<a class="slot is-mine" href="#/booking/${cell.bookingId}" aria-label="${label}, your booking">${icon('user', { size: 14 })}<span>Yours</span></a>`);
            } else if (cell.state === 'booked') {
              rows += String(html`<div class="slot is-booked" aria-label="${label}, booked"><span>Booked</span></div>`);
            } else if (cell.state === 'short') {
              rows += String(html`<div class="slot is-short" title="Not enough free time here for ${fmtDuration(state.duration)}" aria-label="${label}, too short for ${fmtDuration(state.duration)}"><span aria-hidden="true">—</span></div>`);
            } else {
              rows += String(html`<div class="slot is-past" aria-label="${label}, unavailable"></div>`);
            }
          }
        }
      }

      if (!rows) {
        rows = String(html`<div class="sg-band sg-none">No ${band.label.toLowerCase()} hours on this day. Try another time of day.</div>`);
      }

      return html`${head}
        <div class="legend" aria-hidden="true">
          <span><i class="lg lg-open"></i>Off-peak</span><span><i class="lg lg-peak"></i>Peak</span><span><i class="lg lg-sel"></i>Selected</span><span><i class="lg lg-mine"></i>Yours</span><span><i class="lg lg-booked"></i>Booked</span>
        </div>
        <div class="slot-grid-wrap">
          <div class="slot-grid" style="--cols:${cols}" role="grid" aria-label="${type.unit} availability for ${dateLong(state.date)}">
            <div class="sg-head-row">
              <div class="sg-head sg-head-time">Time</div>
              ${day.resources.map((r) => html`<div class="sg-head"><b>${r.resource.name}</b><small>${r.resource.badge ? html`${icon('machine', { size: 12 })}${r.resource.badge}` : r.resource.features[0]}</small></div>`)}
            </div>
            ${raw(rows)}
          </div>
        </div>
        ${day.openCount === 0 ? html`<div class="grid-note">${icon('info', { size: 16 })}<span>Fully booked for ${fmtDuration(state.duration)}. Try a shorter session or another day.</span><button type="button" class="link-btn" data-next-open>Next open day</button></div>` : ''}`;
    };

    const comingSoonHTML = () => {
      const u = user();
      return html`<div class="soon-panel">
        <div class="${cx('soon-media', `accent-${type.accent}`)}">
          ${type.image ? html`<img src="${type.image}" alt="${type.name}" loading="lazy">` : html`<div class="soon-illustration">${icon(type.icon, { size: 96 })}</div>`}
          <span class="soon-ribbon">${icon('sparkles', { size: 14 })}Coming soon</span>
        </div>
        <div class="soon-body">
          <h2>${type.name}</h2>
          <p>${type.description}</p>
          <ul class="soon-highlights">${type.highlights.map((h) => html`<li>${icon(h.icon, { size: 18 })}${h.text}</li>`)}</ul>
          <div class="soon-rates">${type.pricing.summary.map((r) => html`<div><small>${r.label}</small><b>${moneyShort(r.rate)}<span>/hr</span></b><span>${r.when}</span></div>`)}</div>
          <form class="waitlist" data-waitlist novalidate>
            <label class="label" for="wl-email">Get notified when ${type.shortName.toLowerCase()} open for booking</label>
            <div class="waitlist-row">
              <div class="input-wrap has-icon">${icon('mail', { size: 18, className: 'input-icon' })}<input class="input" id="wl-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${u?.email || ''}" required></div>
              <button class="btn btn-primary" type="submit">Notify me</button>
            </div>
            <p class="error" data-error-for="email"></p>
          </form>
          <p class="soon-demo">${icon('flask', { size: 15 })}<span>Prototype: switch on <a href="#/demo">“Preview coming-soon facilities”</a> to try the full booking flow for ${type.shortName.toLowerCase()}, with no code changes.</span></p>
        </div>
      </div>`;
    };

    const renderBody = () => {
      if (!isBookable(type)) {
        bodyEl.innerHTML = String(comingSoonHTML());
        return;
      }
      bodyEl.innerHTML = String(html`
        ${type.status !== 'active' ? html`<div class="preview-banner">${icon('flask', { size: 18 })}<span><b>Preview mode.</b> ${type.name} isn’t launched yet. This booking flow runs entirely from config to show the framework.</span></div>` : ''}
        <div class="book-card">
          <div data-strip-host>${stripHTML()}</div>
          <div data-controls>${controlsHTML()}</div>
        </div>
        <div class="book-card book-grid-card" data-grid>${gridHTML()}</div>`);
      scrollStripToActive(false);
    };

    const refreshStrip = () => {
      const el = qs('[data-strip-host]', bodyEl);
      if (!el) return;
      const scroller = qs('[data-strip-scroller]', el);
      const left = scroller?.scrollLeft || 0;
      el.innerHTML = String(stripHTML());
      const next = qs('[data-strip-scroller]', el);
      if (next) next.scrollLeft = left;
    };
    const refreshControls = () => {
      const el = qs('[data-controls]', bodyEl);
      if (el) el.innerHTML = String(controlsHTML());
    };
    const refreshGrid = () => {
      const el = qs('[data-grid]', bodyEl);
      if (el) el.innerHTML = String(gridHTML());
    };

    function scrollStripToActive(smooth = true) {
      const scroller = qs('[data-strip-scroller]', bodyEl);
      const active = qs('.date-chip.is-active', bodyEl);
      if (!scroller || !active) return;
      const target = active.offsetLeft - scroller.clientWidth / 2 + active.clientWidth / 2;
      scroller.scrollTo({ left: Math.max(0, target), behavior: smooth ? 'smooth' : 'auto' });
    }

    /* ------------ summary ------------ */
    const summaryHTML = () => {
      if (!isBookable(type)) {
        return html`<div class="bs-body"><div class="bs-empty">${icon(type.icon, { size: 30 })}<h3>${type.name}</h3><p>Online booking opens soon. Join the waitlist and we’ll email you first.</p><a class="btn btn-secondary btn-block" href="#/book?type=cricket-lanes">Book cricket lanes instead</a></div></div>`;
      }
      const sel = state.selected;
      if (!sel) {
        return html`
          <div class="bs-bar"><span class="bs-bar-hint">${icon('calendar', { size: 18 })}Tap an open slot to continue</span></div>
          <div class="bs-body">
            <div class="bs-empty">
              <span class="bs-empty-icon">${icon('calendar-plus', { size: 28 })}</span>
              <h3>Select a slot</h3>
              <p>Tap any open time on the grid. Prices update for ${fmtDuration(state.duration)} sessions.</p>
              <ul class="bs-tips">
                <li>${icon('tag', { size: 16 })}<span><b>Off-peak</b> ${moneyShort(type.pricing.baseRate)}/hr · <b>Peak</b> ${moneyShort(Math.max(...type.pricing.bands.map((b) => b.rate)))}/hr</span></li>
                <li>${icon('undo', { size: 16 })}<span>Free cancellation up to 24 h before</span></li>
                <li>${icon('rain', { size: 16 })}<span>Rained out? 100% back, fee included</span></li>
              </ul>
            </div>
          </div>`;
      }
      const resource = getResource(type, sel.resourceId);
      const qt = quote({ typeId: type.id, resourceId: sel.resourceId, date: state.date, start: sel.start, duration: state.duration, addOns: state.addOns });
      const deadline = freeCancelDeadline({ date: state.date, start: sel.start });
      return html`
        <div class="bs-bar">
          <button type="button" class="bs-bar-info" data-sheet-toggle aria-expanded="${state.sheetOpen}">
            <span><b>${resource.name} · ${relDay(state.date)}</b><small>${timeRange(sel.start, sel.start + state.duration)} · ${money(qt.total)}</small></span>
            ${icon(state.sheetOpen ? 'chevron-down' : 'chevron-up', { size: 18 })}
          </button>
          <button type="button" class="btn btn-primary" data-continue>Continue${icon('arrow-right', { size: 16 })}</button>
        </div>
        <div class="bs-body">
          <div class="bs-head">
            <span class="bs-icon">${icon(type.icon, { size: 22 })}</span>
            <div><h3>${resource.name}</h3><p>${resource.features.join(' · ')}</p></div>
            <button type="button" class="icon-btn" data-clear aria-label="Clear selection">${icon('x', { size: 18 })}</button>
          </div>
          <ul class="bs-facts">
            <li>${icon('calendar', { size: 16 })}<span>${dateLong(state.date)}</span></li>
            <li>${icon('clock', { size: 16 })}<span>${timeRange(sel.start, sel.start + state.duration)} · ${durLabel(type, state.duration)}</span></li>
            <li>${icon('users', { size: 16 })}<span>${state.players} player${state.players === 1 ? '' : 's'} <small>(max ${type.booking.players.max})</small></span></li>
          </ul>
          ${type.addOns.length ? html`<div class="addons">
            <p class="bs-label">Add-ons</p>
            ${type.addOns.map((a) => {
              const applies = addOnApplies(a, sel.resourceId);
              const qty = applies ? Number(state.addOns[a.id] || 0) : 0;
              const max = a.maxQty || 1;
              const alt = !applies ? a.resources.map((id) => getResource(type, id)).filter((r) => isSlotAvailable({ typeId: type.id, resourceId: r.id, date: state.date, start: sel.start, duration: state.duration }, { userId: user()?.id }))[0] : null;
              return html`<div class="${cx('addon', !applies && 'is-disabled', qty && 'is-on')}">
                <span class="addon-icon">${icon(a.icon, { size: 20 })}</span>
                <span class="addon-text"><b>${a.name}<span class="addon-price">+${addOnPriceLabel(a)}</span></b><small>${applies ? a.description : `Only on ${a.resources.map((id) => getResource(type, id).name).join(' & ')}`}</small>
                  ${!applies && alt ? html`<button type="button" class="link-btn" data-switch="${alt.id}">Switch to ${alt.name}</button>` : ''}
                </span>
                ${max > 1
                  ? html`<span class="mini-stepper"><button type="button" data-addon="${a.id}" data-delta="-1" aria-label="Remove ${a.name}"${raw(!applies || qty <= 0 ? ' disabled' : '')}>${icon('minus', { size: 14 })}</button><output>${qty}</output><button type="button" data-addon="${a.id}" data-delta="1" aria-label="Add ${a.name}"${raw(!applies || qty >= max ? ' disabled' : '')}>${icon('plus', { size: 14 })}</button></span>`
                  : html`<label class="switch switch-sm"><input type="checkbox" role="switch" data-addon-toggle="${a.id}" aria-label="${a.name}"${raw(qty ? ' checked' : '')}${raw(!applies ? ' disabled' : '')}><span class="switch-track"><span class="switch-thumb"></span></span></label>`}
              </div>`;
            })}
          </div>` : ''}
          <div class="bs-price">${priceRows(qt)}</div>
          <p class="bs-policy">${icon('shield-check', { size: 16 })}<span>${deadline.passed ? 'Inside 24 hours: partial or no refund if you cancel.' : `Free cancellation until ${dateMed(deadline.date)}, ${time12(deadline.minutes)}.`}</span></p>
          <div class="bs-foot">
            <button type="button" class="btn btn-primary btn-lg btn-block bs-cta" data-continue>Continue · ${money(qt.total)}${icon('arrow-right', { size: 18 })}</button>
            <p class="bs-hold">${icon('timer', { size: 14 })}We’ll hold this slot for ${facility.bookingRules.holdMinutes} minutes while you check out.</p>
          </div>
        </div>`;
    };

    const renderSummary = () => {
      summaryEl.innerHTML = String(summaryHTML());
      summaryEl.classList.toggle('has-selection', Boolean(state.selected) && isBookable(type));
      summaryEl.classList.toggle('is-open', state.sheetOpen);
      document.documentElement.classList.toggle('has-book-bar', isBookable(type));
    };

    const renderAll = () => {
      renderTabs();
      renderBody();
      renderSummary();
    };

    /* ------------ actions ------------ */
    const setType = (id) => {
      if (id === state.typeId) return;
      state.typeId = id;
      type = getType(id);
      state.duration = type.booking.defaultDuration;
      state.players = type.booking.players.default;
      state.selected = null;
      state.addOns = {};
      state.sheetOpen = false;
      persist();
      renderAll();
    };

    const setDate = (date) => {
      if (closureOn(date) || !hoursFor(type, date)) {
        toast({ title: 'Closed that day', message: closureOn(date)?.reason || 'Pick another date.', tone: 'warning' });
        return;
      }
      state.date = date;
      state.selected = null;
      persist();
      refreshStrip();
      refreshGrid();
      renderSummary();
      scrollStripToActive();
    };

    const nextOpen = () => {
      for (let d = addDays(state.date, 1); d <= win.last; d = addDays(d, 1)) {
        const day = getDay(state.typeId, d, { duration: state.duration, userId: user()?.id });
        if (!day.closed && day.openCount > 0) return setDate(d);
      }
      toast({ title: 'No open slots in the booking window', tone: 'warning' });
    };

    const select = (resourceId, start) => {
      const same = state.selected && state.selected.resourceId === resourceId && state.selected.start === start;
      state.selected = same ? null : { resourceId, start };
      if (!same) {
        // drop add-ons that don't apply to this resource
        for (const a of type.addOns) if (!addOnApplies(a, resourceId)) delete state.addOns[a.id];
      }
      refreshGrid();
      renderSummary();
    };

    const continueToCheckout = (btn) => {
      const sel = state.selected;
      if (!sel) return;
      const selection = { typeId: state.typeId, resourceId: sel.resourceId, date: state.date, start: sel.start, duration: state.duration, players: state.players, addOns: { ...state.addOns } };
      if (!isSlotAvailable(selection, { userId: user()?.id })) {
        toast({ title: 'That slot was just taken', message: 'Please choose another time.', tone: 'warning' });
        state.selected = null;
        refreshGrid();
        renderSummary();
        return;
      }
      setBusy(btn, true, 'Holding your slot…');
      saveDraft(selection);
      persist();
      setTimeout(() => navigate('/checkout'), 250);
    };

    const openDatePicker = () => {
      let cursor = toUTCDate(state.date);
      const draw = () => {
        const y = cursor.getUTCFullYear();
        const m = cursor.getUTCMonth();
        const days = monthMatrix(y, m);
        const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
        return html`<div class="cal">
          <div class="cal-head">
            <button type="button" class="icon-btn" data-cal="-1" aria-label="Previous month"${raw(first <= win.first ? ' disabled' : '')}>${icon('chevron-left', { size: 20 })}</button>
            <b>${monthYear(first)}</b>
            <button type="button" class="icon-btn" data-cal="1" aria-label="Next month"${raw(addDays(first, 31) > addDays(win.last, 31) ? ' disabled' : '')}>${icon('chevron-right', { size: 20 })}</button>
          </div>
          <div class="cal-grid">
            ${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => html`<span class="cal-wd">${d}</span>`)}
            ${days.map((d) => {
              const outside = d.date < win.first || d.date > win.last;
              const closed = Boolean(closureOn(d.date)) || !hoursFor(type, d.date);
              const disabled = outside || closed || !d.inMonth;
              return html`<button type="button" class="${cx('cal-day', !d.inMonth && 'is-out', d.date === state.date && 'is-active', d.date === win.first && 'is-today', closed && !outside && 'is-closed')}" data-pick="${d.date}"${raw(disabled ? ' disabled' : '')} aria-label="${dateLong(d.date)}${closed ? ', closed' : ''}">${dayNum(d.date)}</button>`;
            })}
          </div>
          <p class="cal-foot">${icon('info', { size: 14 })}Book up to ${facility.bookingRules.horizonDays} days ahead.</p>
        </div>`;
      };
      openModal({
        title: 'Choose a date',
        size: 'sm',
        body: String(draw()),
        onMount(rootEl, api) {
          rootEl.addEventListener('click', (e) => {
            const nav = e.target.closest('[data-cal]');
            const pick = e.target.closest('[data-pick]');
            if (nav && !nav.disabled) {
              cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + Number(nav.dataset.cal), 1));
              api.setBody(String(draw()));
            } else if (pick && !pick.disabled) {
              api.close();
              setDate(pick.dataset.pick);
            }
          });
        },
      });
    };

    /* ------------ events ------------ */
    const offs = [
      on(root, 'click', '[data-type]', (e, b) => setType(b.dataset.type)),
      on(root, 'click', '[data-date]', (e, b) => setDate(b.dataset.date)),
      on(root, 'click', '[data-strip-nav]', (e, b) => {
        const scroller = qs('[data-strip-scroller]', root);
        scroller?.scrollBy({ left: Number(b.dataset.stripNav) * scroller.clientWidth * 0.8, behavior: 'smooth' });
      }),
      on(root, 'click', '[data-open-calendar]', openDatePicker),
      on(root, 'click', '[data-duration]', (e, b) => {
        state.duration = Number(b.dataset.duration);
        validateSelection();
        persist();
        refreshStrip();
        refreshControls();
        refreshGrid();
        renderSummary();
      }),
      on(root, 'click', '[data-players]', (e, b) => {
        const { min, max } = type.booking.players;
        state.players = Math.min(max, Math.max(min, state.players + Number(b.dataset.players)));
        persist();
        refreshControls();
        renderSummary();
      }),
      on(root, 'click', '[data-tod]', (e, b) => {
        state.tod = b.dataset.tod;
        persist();
        refreshControls();
        refreshGrid();
      }),
      on(root, 'click', '[data-cell]', (e, b) => select(b.dataset.resource, Number(b.dataset.start))),
      on(root, 'click', '[data-next-open]', nextOpen),
      on(root, 'click', '[data-clear]', () => {
        state.selected = null;
        state.sheetOpen = false;
        refreshGrid();
        renderSummary();
      }),
      on(root, 'click', '[data-continue]', (e, b) => continueToCheckout(b)),
      on(root, 'click', '[data-sheet-toggle]', () => {
        state.sheetOpen = !state.sheetOpen;
        renderSummary();
      }),
      on(root, 'change', '[data-addon-toggle]', (e, input) => {
        if (input.checked) state.addOns[input.dataset.addonToggle] = 1;
        else delete state.addOns[input.dataset.addonToggle];
        renderSummary();
      }),
      on(root, 'click', '[data-addon]', (e, b) => {
        const a = type.addOns.find((x) => x.id === b.dataset.addon);
        const next = Math.max(0, Math.min(a.maxQty || 1, Number(state.addOns[a.id] || 0) + Number(b.dataset.delta)));
        if (next) state.addOns[a.id] = next;
        else delete state.addOns[a.id];
        renderSummary();
      }),
      on(root, 'click', '[data-switch]', (e, b) => {
        const start = state.selected.start;
        state.selected = { resourceId: b.dataset.switch, start };
        const machine = type.addOns.find((a) => a.resources?.includes(b.dataset.switch));
        if (machine) state.addOns[machine.id] = 1;
        refreshGrid();
        renderSummary();
        toast({ title: `Switched to ${getResource(type, b.dataset.switch).name}`, message: 'Same time, now with a bowling machine.', tone: 'success' });
      }),
      on(root, 'submit', '[data-waitlist]', (e, form) => {
        e.preventDefault();
        const email = form.email.value.trim().toLowerCase();
        const err = qs('[data-error-for="email"]', form);
        if (!isEmail(email)) {
          err.textContent = 'Enter a valid email address.';
          form.email.focus();
          return;
        }
        err.textContent = '';
        const exists = db.find('waitlist', (w) => w.email === email && w.typeId === type.id);
        if (!exists) db.insert('waitlist', { id: uid('wl'), typeId: type.id, email, createdAt: new Date().toISOString() });
        toast({ title: exists ? 'You’re already on the list' : 'You’re on the waitlist!', message: `We’ll email ${email} when ${type.shortName.toLowerCase()} open.`, tone: 'success' });
      }),
    ];

    // keep the grid fresh: slots expire as time passes, other tabs may book
    const tick = setInterval(() => {
      if (!isBookable(type)) return;
      validateSelection();
      refreshGrid();
      renderSummary();
    }, 60000);
    const offData = bus.on(EVT.DATA, (evt) => {
      if (evt?.name === 'bookings' || evt?.op === 'external') {
        validateSelection();
        if (isBookable(type)) {
          refreshStrip();
          refreshGrid();
        }
        renderSummary();
      }
    });
    const offFlags = bus.on(EVT.FLAGS, renderAll);

    validateSelection();
    persist();
    renderAll();
    if (state.selected) {
      setTimeout(() => qs('.slot.is-selected', root)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
    }

    return () => {
      offs.forEach((off) => off());
      offData();
      offFlags();
      clearInterval(tick);
      document.documentElement.classList.remove('has-book-bar');
    };
  },
};

export { minutesUntil };
