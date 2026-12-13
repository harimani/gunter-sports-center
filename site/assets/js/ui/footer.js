import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { facility, fullAddress } from '../config/facility.js';
import { time12 } from '../lib/format.js';
import { parseHM } from '../lib/time.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function hoursRows() {
  const h = facility.hours;
  const fmt = (d) => `${time12(parseHM(h[d].open), { compact: true })} – ${time12(parseHM(h[d].close), { compact: true })}`;
  return [
    { days: 'Mon – Fri', hours: fmt(1) },
    { days: 'Sat – Sun', hours: fmt(6) },
  ];
}

export const dayLabel = (i) => DAYS[i];

export function renderFooter() {
  const year = new Date().getFullYear();
  return html`
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <a class="brand brand-light" href="#/"><img src="assets/img/brand/logo-sm.png" alt="" width="52" height="48"><span class="brand-text"><strong>Gunter Sports Center</strong><small>Natural-turf cricket · Gunter, TX</small></span></a>
          <p>${facility.intro}</p>
          <div class="social">
            <a href="${facility.links.facebook}" target="_blank" rel="noopener" aria-label="Facebook">${icon('facebook', { size: 18 })}</a>
            <a href="${facility.links.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${icon('instagram', { size: 18 })}</a>
            <a href="${facility.links.cricclubs}" target="_blank" rel="noopener" aria-label="CricClubs">${icon('trophy', { size: 18 })}</a>
            <a href="${facility.links.reviews}" target="_blank" rel="noopener" aria-label="Google reviews">${icon('star', { size: 18 })}</a>
          </div>
        </div>
        <div>
          <h3 class="footer-title">Play</h3>
          <ul class="footer-links">
            <li><a href="#/book">Book a lane</a></li>
            <li><a href="#/facilities">Facilities</a></li>
            <li><a href="#/pricing">Pricing & add-ons</a></li>
            <li><a href="#/gallery">Gallery</a></li>
          </ul>
        </div>
        <div>
          <h3 class="footer-title">Account</h3>
          <ul class="footer-links">
            <li><a href="#/account/bookings">My bookings</a></li>
            <li><a href="#/account/payments">Payment methods</a></li>
            <li><a href="#/signup">Create account</a></li>
            <li><a href="#/policies">Policies & waiver</a></li>
          </ul>
        </div>
        <div>
          <h3 class="footer-title">Visit</h3>
          <ul class="footer-contact">
            <li>${icon('map-pin', { size: 16 })}<a href="${facility.links.directions}" target="_blank" rel="noopener">${fullAddress()}</a></li>
            <li>${icon('phone', { size: 16 })}<a href="tel:${facility.phoneE164}">${facility.phone}</a></li>
            <li>${icon('mail', { size: 16 })}<a href="mailto:${facility.email}">${facility.email}</a></li>
            ${hoursRows().map((r) => html`<li>${icon('clock', { size: 16 })}<span>${r.days} · ${r.hours}</span></li>`)}
          </ul>
        </div>
      </div>
      <div class="container footer-bottom">
        <p>© ${year} ${facility.legalName}. All rights reserved.</p>
        <p class="footer-meta">
          <a href="#/policies">Cancellation & refunds</a><span aria-hidden="true">·</span>
          <a href="#/policies?s=terms">Terms</a><span aria-hidden="true">·</span>
          <a href="#/demo">${icon('flask', { size: 14 })} Prototype tools</a>
        </p>
      </div>
    </footer>`;
}
