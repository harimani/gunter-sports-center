/** Facilities, pricing, contact, policies and 404 pages. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, formData, showFieldErrors, setBusy } from '../lib/dom.js';
import { facility, fullAddress } from '../config/facility.js';
import { catalog } from '../config/catalog.js';
import { faqs } from '../config/content.js';
import { billing, cancellationPolicy, promoCodes, waiver, facilityRules } from '../config/policies.js';
import { moneyShort, money } from '../lib/format.js';
import { isEmail } from '../lib/validate.js';
import { uid } from '../lib/id.js';
import { isBookable } from '../services/availability.js';
import { addOnPriceLabel } from '../services/pricing.js';
import { currentUser, fullName } from '../services/auth.js';
import { db, latency } from '../services/db.js';
import { pageHero, sectionHead, field, textareaField, selectField, emptyState } from '../ui/components.js';
import { toast } from '../ui/toast.js';
import { facilityCard, faqList } from './home.js';
import { hoursRows } from '../ui/footer.js';

/* ---------------- Facilities ---------------- */
export const facilitiesView = {
  title: 'Facilities',
  render() {
    return html`
      ${pageHero({
        eyebrow: 'Facilities',
        title: 'One venue. More ways to play.',
        text: 'Natural-turf practice lanes are bookable today. Our oval and new pickleball courts plug into the same booking system as they launch.',
        crumbs: [{ href: '#/', label: 'Home' }, { label: 'Facilities' }],
        image: 'assets/img/gallery/ground-match-1.jpg',
      })}
      <section class="section container">
        <div class="facility-grid">${catalog.types.map(facilityCard)}</div>
      </section>
      ${catalog.types.map((t, i) => html`<section class="${cx('section', i % 2 === 0 && 'section-tint')}" id="${t.id}">
        <div class="container facility-detail ${i % 2 ? 'is-flipped' : ''}">
          <div class="fd-media">
            ${t.image ? html`<img src="${t.image}" alt="${t.name}" loading="lazy">` : html`<div class="${cx('fd-illustration', `accent-${t.accent}`)}">${icon(t.icon, { size: 120 })}<span>Courts coming to Gunter</span></div>`}
          </div>
          <div class="fd-body">
            <p class="eyebrow">${icon(t.icon, { size: 16 })}${t.sport}${t.status !== 'active' ? ' · Coming soon' : ''}</p>
            <h2 class="section-title">${t.name}</h2>
            <p class="section-text">${t.description}</p>
            <ul class="fd-highlights">${t.highlights.map((h) => html`<li>${icon(h.icon, { size: 20 })}<span>${h.text}</span></li>`)}</ul>
            <div class="fd-specs">
              <div><small>${t.unitPlural}</small><b>${t.resources.length}</b></div>
              <div><small>Session length</small><b>${t.booking.durations.map((d) => (d % 60 ? `${d / 60}` : d / 60)).join(' / ')} hrs</b></div>
              <div><small>Players</small><b>${t.booking.players.min}–${t.booking.players.max}</b></div>
              <div><small>From</small><b>${moneyShort(Math.min(t.pricing.baseRate, ...t.pricing.bands.map((b) => b.rate)))}/hr</b></div>
            </div>
            ${isBookable(t)
              ? html`<a class="btn btn-primary" href="#/book?type=${t.id}">${icon('calendar', { size: 18 })}<span>Book ${t.unitPlural.toLowerCase()}</span></a>`
              : html`<a class="btn btn-secondary" href="#/book?type=${t.id}">${icon('bell', { size: 18 })}<span>Join the waitlist</span></a>`}
          </div>
        </div>
      </section>`)}`;
  },
};

/* ---------------- Pricing ---------------- */
export const pricingView = {
  title: 'Pricing',
  render() {
    return html`
      ${pageHero({
        eyebrow: 'Pricing',
        title: 'Simple, fair, per-lane pricing',
        text: 'Pay per lane per hour and share it with up to 6 players. No membership required.',
        crumbs: [{ href: '#/', label: 'Home' }, { label: 'Pricing' }],
        image: 'assets/img/gallery/lanes-nets-light-tower.jpg',
      })}
      <section class="section container">
        ${catalog.types.map((t) => html`<div class="${cx('price-block', t.status !== 'active' && 'is-soon')}">
          <div class="price-block-head">
            <span class="pb-icon">${icon(t.icon, { size: 22 })}</span>
            <div><h2>${t.name}</h2><p>${t.tagline}</p></div>
            ${t.status !== 'active' ? html`<span class="badge badge-warning">${icon('sparkles', { size: 13 })}Coming soon</span>` : html`<a class="btn btn-primary btn-sm" href="#/book?type=${t.id}">Book now</a>`}
          </div>
          <div class="price-cols">
            ${t.pricing.summary.map((r, i) => html`<div class="${cx('price-tier', i > 0 && 'is-peak')}">
              <span class="pt-label">${icon(i === 0 ? 'sunrise' : 'moon', { size: 16 })}${r.label}</span>
              <b>${moneyShort(r.rate)}<small>/hr per ${t.unit.toLowerCase()}</small></b>
              <span class="pt-when">${r.when}</span>
            </div>`)}
            <div class="price-addons">
              <p class="label">Add-ons</p>
              <ul>${t.addOns.map((a) => html`<li>${icon(a.icon, { size: 16 })}<span>${a.name}<small>${a.description}</small></span><b>${addOnPriceLabel(a)}</b></li>`)}</ul>
            </div>
          </div>
        </div>`)}
        <p class="fine-print">${icon('info', { size: 15 })}Prices in USD. ${billing.taxLabel} applies to rentals and add-ons, plus a ${money(billing.bookingFee.amount)} online booking fee per booking. Prototype prices: to be confirmed by GSC.</p>
      </section>

      <section class="section section-tint">
        <div class="container policy-split">
          <div>
            ${sectionHead({ eyebrow: 'Cancellation & refunds', title: 'Plans change. Weather happens.', text: cancellationPolicy.summary })}
            <ol class="tier-cards">
              ${cancellationPolicy.tiers.map((t) => html`<li class="${cx('tier-card', `p-${t.percent}`)}"><b>${t.percent}%</b><span>${t.label}</span><small>${t.when}</small></li>`)}
              <li class="tier-card p-rain"><b>100%</b><span>Rain-out guarantee</span><small>GSC cancels for weather, fee included</small></li>
            </ol>
            <a class="link" href="#/policies">Read the full policy →</a>
          </div>
          <div class="promo-box">
            <h3>${icon('tag', { size: 20 })}Current promo codes</h3>
            <ul>${promoCodes.map((p) => html`<li><span class="mono promo-code">${p.code}</span><span>${p.description}</span></li>`)}</ul>
            <p class="muted">Enter a code at checkout. One code per booking.</p>
          </div>
        </div>
      </section>

      <section class="section container">
        ${sectionHead({ eyebrow: 'Coming next', title: 'Packages & memberships', text: 'Prepaid lane-hour packs and monthly plans are planned for Phase 2, following what DFW players already use.' })}
        <div class="plan-grid">
          ${[
            { name: '10-hour pack', price: 'Save ~10%', text: 'Prepay 10 lane-hours, valid 6 months.', icon: 'ticket' },
            { name: 'Squad monthly', price: '8 hrs / month', text: 'Recurring weekly slot for teams & academies.', icon: 'users' },
            { name: 'Machine pass', price: 'Unlimited machine', text: 'Bowling machine included on every booking.', icon: 'machine' },
          ].map((p) => html`<div class="plan-card"><span class="plan-icon">${icon(p.icon, { size: 22 })}</span><h3>${p.name}</h3><b>${p.price}</b><p>${p.text}</p><span class="badge badge-neutral">Phase 2</span></div>`)}
        </div>
      </section>`;
  },
};

/* ---------------- Contact ---------------- */
export const contactView = {
  title: 'Contact',
  render(ctx) {
    const u = currentUser();
    const topic = ctx.query.topic === 'event' ? 'Host a match or tournament' : '';
    return html`
      ${pageHero({
        eyebrow: 'Contact',
        title: 'Come play at GSC',
        text: `${fullAddress()} · ${facility.address.county}`,
        crumbs: [{ href: '#/', label: 'Home' }, { label: 'Contact' }],
        image: 'assets/img/gallery/ground-outfield-3.jpg',
      })}
      <section class="section container contact-grid">
        <div class="contact-cards">
          <a class="contact-card" href="${facility.links.directions}" target="_blank" rel="noopener">${icon('map-pin', { size: 22 })}<span><b>Address</b><small>${fullAddress()}</small><small class="muted">Plus code ${facility.geo.plusCode}</small></span>${icon('arrow-up-right', { size: 18 })}</a>
          <a class="contact-card" href="tel:${facility.phoneE164}">${icon('phone', { size: 22 })}<span><b>Call or text</b><small>${facility.phone}</small></span>${icon('arrow-up-right', { size: 18 })}</a>
          <a class="contact-card" href="mailto:${facility.email}">${icon('mail', { size: 22 })}<span><b>Email</b><small>${facility.email}</small></span>${icon('arrow-up-right', { size: 18 })}</a>
          <div class="contact-card">${icon('clock', { size: 22 })}<span><b>Hours</b>${hoursRows().map((r) => html`<small>${r.days}: ${r.hours}</small>`)}<small class="muted">${facility.hoursNote}</small></span></div>
          <div class="social-row">
            <a class="btn btn-secondary btn-sm" href="${facility.links.facebook}" target="_blank" rel="noopener">${icon('facebook', { size: 16 })}<span>Facebook</span></a>
            <a class="btn btn-secondary btn-sm" href="${facility.links.instagram}" target="_blank" rel="noopener">${icon('instagram', { size: 16 })}<span>@gsc.cricket</span></a>
            <a class="btn btn-secondary btn-sm" href="${facility.links.cricclubs}" target="_blank" rel="noopener">${icon('trophy', { size: 16 })}<span>CricClubs</span></a>
          </div>
        </div>
        <form class="panel contact-form" data-contact novalidate>
          <h2 class="panel-title">Send us a message</h2>
          <p class="muted">Ground hire, tournaments, academy sessions or anything else. We reply within one business day.</p>
          <div class="field-row">
            ${field({ name: 'name', label: 'Name', value: u ? fullName(u) : '', autocomplete: 'name' })}
            ${field({ name: 'email', label: 'Email', type: 'email', value: u?.email || '', autocomplete: 'email' })}
          </div>
          ${selectField({ name: 'topic', label: 'Topic', value: topic, options: ['', 'Lane booking help', 'Host a match or tournament', 'Coaching & academy', 'Pickleball waitlist', 'Billing or refund', 'Other'].map((v) => ({ value: v, label: v || 'Select a topic…' })) })}
          ${textareaField({ name: 'message', label: 'Message', rows: 5, placeholder: 'How can we help?' })}
          <button class="btn btn-primary" type="submit">${icon('message', { size: 18 })}<span>Send message</span></button>
        </form>
      </section>
      <section class="container map-wide">
        <iframe title="Map: ${fullAddress()}" src="${facility.links.mapEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
      </section>
      <section class="section container" id="faq">
        ${sectionHead({ eyebrow: 'FAQ', title: 'Answers before you ask' })}
        ${faqList(faqs)}
      </section>`;
  },
  mount(root) {
    if (location.hash.includes('#faq')) setTimeout(() => qs('#faq', root)?.scrollIntoView({ behavior: 'smooth' }), 100);
    return on(root, 'submit', '[data-contact]', async (e, form) => {
      e.preventDefault();
      const d = formData(form);
      const errors = {};
      if (!d.name) errors.name = 'Enter your name.';
      if (!isEmail(d.email)) errors.email = 'Enter a valid email.';
      if (!d.topic) errors.topic = 'Choose a topic.';
      if ((d.message || '').length < 10) errors.message = 'Tell us a little more (10+ characters).';
      if (!showFieldErrors(form, errors)) return;
      const btn = qs('button[type="submit"]', form);
      setBusy(btn, true, 'Sending…');
      await latency(500, 900);
      db.insert('messages', { id: uid('msg'), ...d, createdAt: new Date().toISOString() });
      form.reset();
      setBusy(btn, false);
      toast({ title: 'Message sent', message: `Thanks ${d.name.split(' ')[0]}. We’ll reply to ${d.email} within one business day.`, tone: 'success' });
    });
  },
};

/* ---------------- Policies ---------------- */
export const policiesView = {
  title: 'Policies',
  render() {
    return html`
      ${pageHero({ eyebrow: 'Policies', title: 'Cancellation, refunds & facility rules', crumbs: [{ href: '#/', label: 'Home' }, { label: 'Policies' }], compact: true })}
      <section class="section container prose-layout">
        <nav class="toc" aria-label="On this page">
          <a href="#/policies?s=cancellation">Cancellation & refunds</a>
          <a href="#/policies?s=payments">Payments</a>
          <a href="#/policies?s=rules">Facility rules</a>
          <a href="#/policies?s=waiver">Waiver</a>
          <a href="#/policies?s=terms">Terms & privacy</a>
        </nav>
        <article class="prose">
          <h2 id="cancellation">Cancellation & refunds</h2>
          <p>${cancellationPolicy.summary}</p>
          <div class="table-wrap"><table class="policy-table">
            <thead><tr><th>When you cancel</th><th>Refund (lane, add-ons & tax)</th><th>Booking fee</th></tr></thead>
            <tbody>
              ${cancellationPolicy.tiers.map((t) => html`<tr><td>${t.when}</td><td><b>${t.percent}%</b></td><td>Kept</td></tr>`)}
              <tr><td>GSC cancels (weather, maintenance)</td><td><b>100%</b></td><td>Refunded</td></tr>
            </tbody>
          </table></div>
          <ul>
            <li>Cancel any time from <a href="#/account/bookings">My bookings</a>. The refund amount is shown before you confirm.</li>
            <li>Choose a refund to your <b>original card</b> (5–10 business days) or as <b>GSC credit</b> (instant).</li>
            <li>If you paid partly with GSC credit, that portion always returns as credit.</li>
            <li>Sessions can’t be cancelled after they start. No-shows aren’t refunded.</li>
          </ul>
          <h2 id="payments">Payments</h2>
          <p>Payments are taken in full when you book. Cards are tokenized by our payment processor and may require 3-D Secure verification by your bank. Prices include peak/off-peak rates; ${billing.taxLabel.toLowerCase()} applies, and a ${money(billing.bookingFee.amount)} booking fee covers online payment processing.</p>
          <h2 id="rules">Facility rules</h2>
          <ul class="rules">${facilityRules.map((r) => html`<li>${icon(r.icon, { size: 18 })}<span>${r.text}</span></li>`)}</ul>
          <h2 id="waiver">${waiver.title}</h2>
          <p class="muted">Version ${waiver.version}. Accepted at sign-up or checkout.</p>
          ${waiver.sections.map((s) => html`<h3>${s.heading}</h3><p>${s.body}</p>`)}
          <p class="note-box">${icon('info', { size: 16 })}<span>${waiver.disclaimer}</span></p>
          <h2 id="terms">Terms & privacy</h2>
          <p>By booking you agree to these policies. We use your details only to manage bookings, payments and safety communications, and never sell your data. This website is a <b>prototype</b>: no real payments are processed and data is stored only in your browser.</p>
        </article>
      </section>`;
  },
  mount(root, ctx) {
    if (ctx.query.s) setTimeout(() => qs(`#${CSS.escape(ctx.query.s)}`, root)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return null;
  },
};

/* ---------------- 404 ---------------- */
export const notFoundView = {
  title: 'Page not found',
  render: () => html`<section class="container section">${emptyState({
    iconName: 'target',
    title: 'That’s gone through to the keeper',
    text: 'We couldn’t find that page. It may have moved.',
    action: html`<div class="empty-actions"><a class="btn btn-primary" href="#/">Go home</a><a class="btn btn-secondary" href="#/book">Book a lane</a></div>`,
  })}</section>`,
};

export { raw };
