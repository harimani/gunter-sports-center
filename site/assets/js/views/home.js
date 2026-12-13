import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs } from '../lib/dom.js';
import { facility, fullAddress } from '../config/facility.js';
import { catalog } from '../config/catalog.js';
import { reviews, reviewHighlights, features, steps, gallery, faqs, events, community } from '../config/content.js';
import { cancellationPolicy } from '../config/policies.js';
import { money, moneyShort, relDay, time12, duration as fmtDuration, dateMed } from '../lib/format.js';
import { today, addDays } from '../lib/time.js';
import { nextAvailable, isBookable } from '../services/availability.js';
import { fromRate, addOnPriceLabel } from '../services/pricing.js';
import { currentUser } from '../services/auth.js';
import { navigate, buildHash } from '../lib/router.js';
import { sectionHead, stars5 } from '../ui/components.js';
import { hoursRows } from '../ui/footer.js';
import { openLightbox } from '../ui/lightbox.js';

export const faqList = (items) => html`<div class="faq">
  ${items.map((f, i) => html`<details class="faq-item"${raw(i === 0 ? ' open' : '')}>
    <summary><span>${f.q}</span>${icon('plus', { size: 18, className: 'faq-icon' })}</summary>
    <div class="faq-a"><p>${f.a}</p></div>
  </details>`)}
</div>`;

export function reviewCard(r) {
  const initials = r.name.split(' ').map((p) => p[0]).join('').slice(0, 2);
  return html`<figure class="review-card">
    <div class="review-top">${stars5(r.rating)}<span class="review-src">${icon('star', { size: 13 })} Google</span></div>
    <blockquote><p>${r.text}</p></blockquote>
    <figcaption><span class="review-avatar">${initials}</span><span><b>${r.name}</b><small>${r.meta} · ${r.when}</small></span></figcaption>
  </figure>`;
}

export function facilityCard(t) {
  const active = isBookable(t);
  const soon = t.status !== 'active';
  return html`<article class="${cx('facility-card', `accent-${t.accent}`, soon && 'is-soon')}">
    <div class="fc-media">
      ${t.image ? html`<img src="${t.image}" alt="${t.name} at Gunter Sports Center" loading="lazy" decoding="async">` : html`<div class="fc-illustration">${icon(t.icon, { size: 64 })}</div>`}
      <span class="fc-badge">${soon ? html`${icon('sparkles', { size: 14 })}${active ? 'Preview' : 'Coming soon'}` : html`${icon('check-circle', { size: 14 })}Book online`}</span>
    </div>
    <div class="fc-body">
      <p class="fc-sport">${icon(t.icon, { size: 16 })}${t.sport} · ${t.resources.length} ${t.resources.length === 1 ? t.unit.toLowerCase() : t.unitPlural.toLowerCase()}</p>
      <h3>${t.name}</h3>
      <p class="fc-text">${t.tagline}</p>
      <ul class="fc-highlights">${t.highlights.slice(0, 3).map((h) => html`<li>${icon(h.icon, { size: 16 })}${h.text}</li>`)}</ul>
      <div class="fc-foot">
        <span class="fc-price">${soon && !active ? 'Planned from' : 'From'} <b>${moneyShort(fromRate(t.id))}</b>/hr</span>
        ${active
          ? html`<a class="btn btn-primary btn-sm" href="#/book?type=${t.id}">Book ${t.unitPlural.toLowerCase()}${icon('arrow-right', { size: 16 })}</a>`
          : html`<a class="btn btn-secondary btn-sm" href="#/book?type=${t.id}">Join waitlist</a>`}
      </div>
    </div>
  </article>`;
}

function heroNext() {
  const user = currentUser();
  const next = nextAvailable('cricket-lanes', { duration: 60, userId: user?.id });
  if (!next) return '';
  return html`<a class="hero-float hero-next" href="${buildHash('/book', { type: 'cricket-lanes', date: next.date, duration: 60, resource: next.resource.id, start: next.start })}">
    <span class="hn-live"><span class="pulse"></span>Next available</span>
    <span class="hn-main"><b>${relDay(next.date)} · ${time12(next.start)}</b><small>${next.resource.name} · 1 hr · ${money(next.price)}</small></span>
    <span class="hn-go">${icon('arrow-right', { size: 18 })}</span>
  </a>`;
}

export const homeView = {
  title: '',
  render() {
    const lanes = catalog.types[0];
    const t = today();
    const dates = Array.from({ length: 14 }, (_, i) => addDays(t, i));
    const shots = gallery.filter((g) => g.kind !== 'video').slice(0, 7);
    const ev = events[0];
    return html`
    <section class="hero">
      <div class="hero-bg" aria-hidden="true"></div>
      <div class="container hero-grid">
        <div class="hero-copy">
          <a class="hero-chip" href="${facility.links.reviews}" target="_blank" rel="noopener">
            ${stars5(facility.rating.value)}<b>${facility.rating.value}</b><span>${facility.rating.count} Google reviews</span>
          </a>
          <h1 class="hero-title">Real turf.<br><span>Real cricket.</span></h1>
          <p class="hero-lead">Book natural-turf practice lanes at Gunter Sports Center in under a minute. Bowling machines, coaching and a rain-out guarantee, all online.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="#/book">${icon('calendar', { size: 20 })}<span>Book a lane</span></a>
            <a class="btn btn-outline-light btn-lg" href="#/pricing">View pricing</a>
          </div>
          <ul class="hero-trust">
            <li>${icon('zap', { size: 16 })}Instant confirmation</li>
            <li>${icon('undo', { size: 16 })}Free cancellation up to 24 h</li>
            <li>${icon('shield-check', { size: 16 })}Secure payments</li>
          </ul>
        </div>
        <div class="hero-media">
          <figure class="hero-photo">
            <img src="assets/img/gallery/ground-aerial.jpg" alt="Aerial view of the natural-turf cricket oval at Gunter Sports Center" width="680" height="382" fetchpriority="high">
            <figcaption>${icon('map-pin', { size: 14 })}${facility.address.city}, ${facility.address.state} · natural-turf oval</figcaption>
          </figure>
          <figure class="hero-photo hero-photo-2">
            <img src="assets/img/gallery/lanes-batting-3.jpg" alt="Batting practice against a bowling machine in the nets" width="480" height="480">
          </figure>
          <div data-hero-next>${heroNext()}</div>
          <div class="hero-float hero-quote">${icon('quote', { size: 16 })}<span>“Amazing pitch, well maintained and rolled after every inning.”</span></div>
        </div>
      </div>
    </section>

    <section class="container quick-book-wrap" aria-label="Quick booking">
      <form class="quick-book" data-quick-book>
        <div class="qb-field">
          <label for="qb-type">${icon('layers', { size: 16 })}Facility</label>
          <select id="qb-type" name="type">${catalog.types.map((ct) => html`<option value="${ct.id}">${ct.shortName}${ct.status !== 'active' ? ' (coming soon)' : ''}</option>`)}</select>
        </div>
        <div class="qb-field">
          <label for="qb-date">${icon('calendar', { size: 16 })}Date</label>
          <select id="qb-date" name="date">${dates.map((d, i) => html`<option value="${d}">${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dateMed(d)}</option>`)}</select>
        </div>
        <div class="qb-field">
          <label for="qb-duration">${icon('timer', { size: 16 })}Duration</label>
          <select id="qb-duration" name="duration">${lanes.booking.durations.map((d) => html`<option value="${d}">${fmtDuration(d)}</option>`)}</select>
        </div>
        <div class="qb-field">
          <label for="qb-players">${icon('users', { size: 16 })}Players</label>
          <select id="qb-players" name="players">${[1, 2, 3, 4, 5, 6].map((n) => html`<option value="${n}"${raw(n === 2 ? ' selected' : '')}>${n} player${n > 1 ? 's' : ''}</option>`)}</select>
        </div>
        <button class="btn btn-primary btn-lg qb-submit" type="submit">${icon('search', { size: 18 })}<span>Check availability</span></button>
      </form>
    </section>

    <section class="container stats" aria-label="At a glance">
      <div class="stat"><b>${facility.rating.value}${raw('<span class="stat-star">★</span>')}</b><span>Google rating · ${facility.rating.count} reviews</span></div>
      <div class="stat"><b>${lanes.resources.length}</b><span>Natural-turf practice lanes</span></div>
      <div class="stat"><b>7</b><span>Days a week, evenings included</span></div>
      <div class="stat"><b>100%</b><span>Refund if we’re rained out</span></div>
    </section>

    <section class="section container" id="facilities">
      ${sectionHead({ eyebrow: 'One venue, more sports', title: 'Lanes today. Ground and pickleball next.', text: 'Book practice lanes online now. Our natural-turf ground and new pickleball courts join the same booking system soon.', action: html`<a class="btn btn-ghost" href="#/facilities">All facilities${icon('arrow-right', { size: 16 })}</a>` })}
      <div class="facility-grid">${catalog.types.map(facilityCard)}</div>
    </section>

    <section class="section section-tint">
      <div class="container">
        ${sectionHead({ eyebrow: 'Why players choose GSC', title: 'Built for serious practice', text: facility.intro, align: 'center' })}
        <div class="feature-grid">
          ${features.map((f) => html`<article class="feature"><span class="feature-icon">${icon(f.icon, { size: 24 })}</span><h3>${f.title}</h3><p>${f.text}</p></article>`)}
        </div>
      </div>
    </section>

    <section class="section container how">
      ${sectionHead({ eyebrow: 'How it works', title: 'From couch to crease in three taps', align: 'center' })}
      <ol class="steps">
        ${steps.map((s, i) => html`<li class="step"><span class="step-num">${i + 1}</span><span class="step-icon">${icon(s.icon, { size: 26 })}</span><h3>${s.title}</h3><p>${s.text}</p></li>`)}
      </ol>
    </section>

    <section class="section section-navy">
      <div class="container pricing-teaser">
        <div>
          <p class="eyebrow eyebrow-light">Simple pricing</p>
          <h2 class="section-title light">Per lane, per hour. Up to 6 players.</h2>
          <p class="section-text light">No membership needed. Split the lane with your squad and pay one price.</p>
          <ul class="pt-addons">
            ${lanes.addOns.map((a) => html`<li>${icon(a.icon, { size: 18 })}<span>${a.name}</span><b>+${addOnPriceLabel(a)}</b></li>`)}
          </ul>
          <a class="btn btn-primary" href="#/pricing">Full pricing & policy${icon('arrow-right', { size: 16 })}</a>
        </div>
        <div class="rate-cards">
          ${lanes.pricing.summary.map((r, i) => html`<div class="${cx('rate-card', i === 1 && 'is-peak')}">
            <span class="rate-label">${icon(i === 0 ? 'sunrise' : 'moon', { size: 18 })}${r.label}</span>
            <b class="rate-price">${moneyShort(r.rate)}<small>/hr</small></b>
            <span class="rate-when">${r.when}</span>
          </div>`)}
          <p class="rate-note">${icon('undo', { size: 15 })}${cancellationPolicy.summary}</p>
        </div>
      </div>
    </section>

    <section class="section container" id="reviews">
      <div class="reviews-head">
        <div class="rating-card">
          <b class="rating-big">${facility.rating.value}</b>
          ${stars5(facility.rating.value)}
          <span>${facility.rating.count} Google reviews</span>
          <a class="btn btn-secondary btn-sm" href="${facility.links.reviews}" target="_blank" rel="noopener">Read on Google${icon('external', { size: 14 })}</a>
        </div>
        <div>
          <p class="eyebrow">What players say</p>
          <h2 class="section-title">“One of the best-quality cricket grounds in DFW.”</h2>
          <ul class="highlight-list">${reviewHighlights.map((h) => html`<li>${icon('quote', { size: 16 })}<span>${h}</span></li>`)}</ul>
        </div>
      </div>
      <div class="review-scroller" tabindex="0" aria-label="Google reviews">${reviews.map(reviewCard)}</div>
    </section>

    <section class="section section-tint">
      <div class="container event-feature">
        <div class="event-media">
          <img src="${ev.image}" alt="CMCE Chicago players celebrating the U-13 GSC Winter Cup" loading="lazy" width="315" height="315">
          <img src="${ev.poster}" alt="GSC Winter Cup 2025 poster" loading="lazy" width="315" height="315">
        </div>
        <div>
          <p class="eyebrow">${icon('trophy', { size: 16 })}Events & tournaments</p>
          <h2 class="section-title">${ev.title}</h2>
          <p class="event-sub">${ev.subtitle}</p>
          <p class="section-text">${ev.body}</p>
          <p class="community-label">Clubs & academies that have played at GSC</p>
          <ul class="community">${community.map((c) => html`<li>${c}</li>`)}</ul>
          <a class="btn btn-secondary" href="#/contact?topic=event">Host your tournament${icon('arrow-right', { size: 16 })}</a>
        </div>
      </div>
    </section>

    <section class="section container">
      ${sectionHead({ eyebrow: 'Gallery', title: 'Life at GSC', action: html`<a class="btn btn-ghost" href="#/gallery">See all photos & videos${icon('arrow-right', { size: 16 })}</a>` })}
      <div class="mosaic">
        ${shots.map((g, i) => html`<button type="button" class="${cx('mosaic-item', `m-${i}`)}" data-shot="${i}" aria-label="Open photo: ${g.caption}"><img src="${g.src}" alt="${g.caption}" loading="lazy" decoding="async"><span class="mosaic-cap">${g.caption}</span></button>`)}
      </div>
    </section>

    <section class="section section-tint" id="visit">
      <div class="container visit">
        <div class="visit-info">
          <p class="eyebrow">Visit us</p>
          <h2 class="section-title">Find the turf</h2>
          <ul class="visit-list">
            <li>${icon('map-pin', { size: 20 })}<div><b>${facility.address.line1}</b><span>${facility.address.city}, ${facility.address.state} ${facility.address.zip} · ${facility.address.county}</span></div></li>
            <li>${icon('clock', { size: 20 })}<div>${hoursRows().map((r) => html`<span class="hours-row"><b>${r.days}</b><span>${r.hours}</span></span>`)}</div></li>
            <li>${icon('phone', { size: 20 })}<div><a href="tel:${facility.phoneE164}"><b>${facility.phone}</b></a><a href="mailto:${facility.email}">${facility.email}</a></div></li>
          </ul>
          <div class="visit-actions">
            <a class="btn btn-primary" href="${facility.links.directions}" target="_blank" rel="noopener">${icon('navigation', { size: 18 })}<span>Get directions</span></a>
            <a class="btn btn-secondary" href="#/contact">Contact us</a>
          </div>
        </div>
        <div class="map-frame">
          <iframe title="Map showing Gunter Sports Center, ${fullAddress()}" src="${facility.links.mapEmbed}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
        </div>
      </div>
    </section>

    <section class="section container faq-section">
      ${sectionHead({ eyebrow: 'Good to know', title: 'Frequently asked questions', action: html`<a class="btn btn-ghost" href="#/contact#faq">More answers${icon('arrow-right', { size: 16 })}</a>` })}
      ${faqList(faqs.slice(0, 5))}
    </section>

    <section class="container cta-band-wrap">
      <div class="cta-band">
        <div>
          <h2>Your next net session is a few taps away.</h2>
          <p>Pick a lane, add a bowling machine and pay securely. Cancel free up to 24 hours before.</p>
        </div>
        <a class="btn btn-primary btn-lg" href="#/book">${icon('calendar', { size: 20 })}<span>Book a lane</span></a>
      </div>
    </section>`;
  },

  mount(root) {
    const shots = gallery.filter((g) => g.kind !== 'video').slice(0, 7);
    const offs = [
      on(root, 'submit', '[data-quick-book]', (e, form) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        navigate(buildHash('/book', d));
      }),
      on(root, 'click', '[data-shot]', (e, btn) => openLightbox(shots, Number(btn.dataset.shot))),
    ];
    const typeSel = qs('#qb-type', root);
    const durSel = qs('#qb-duration', root);
    typeSel.addEventListener('change', () => {
      const t = catalog.types.find((x) => x.id === typeSel.value);
      durSel.innerHTML = t.booking.durations.map((d) => `<option value="${d}">${t.booking.durationLabels?.[d] || fmtDuration(d)}</option>`).join('');
    });
    // Refresh the "next available" widget every minute
    const timer = setInterval(() => {
      const el = qs('[data-hero-next]', root);
      if (el) el.innerHTML = String(heroNext());
    }, 60000);
    return () => {
      offs.forEach((off) => off());
      clearInterval(timer);
    };
  },
};
