/** Shared presentational helpers (return SafeHTML). */
import { html, raw, esc, cx, attr } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { money } from '../lib/format.js';
import { hashString } from '../lib/id.js';

/* ---------- Brand marks (simplified, for prototype UI) ---------- */
const BRAND_SVGS = {
  visa: '<rect width="38" height="24" rx="4" fill="#1A1F71"/><text x="19" y="16.3" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="10.5" font-weight="700" font-style="italic" fill="#fff" letter-spacing=".6">VISA</text>',
  mastercard: '<rect width="38" height="24" rx="4" fill="#111827"/><circle cx="15.5" cy="12" r="6.5" fill="#EB001B"/><circle cx="22.5" cy="12" r="6.5" fill="#F79E1B"/><path d="M19 6.52A6.5 6.5 0 0 1 19 17.48A6.5 6.5 0 0 1 19 6.52Z" fill="#FF5F00"/>',
  amex: '<rect width="38" height="24" rx="4" fill="#2E77BC"/><text x="19" y="15.6" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="8.4" font-weight="800" fill="#fff" letter-spacing=".7">AMEX</text>',
  discover: '<rect x=".5" y=".5" width="37" height="23" rx="3.5" fill="#fff" stroke="#CBD5E1"/><text x="19" y="13.6" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="6.1" font-weight="800" fill="#1F2937" letter-spacing=".2">DISCOVER</text><rect x="7" y="16.5" width="24" height="2" rx="1" fill="#F48120"/>',
  unknown: '<rect width="38" height="24" rx="4" fill="#E2E8F0"/><rect x="5" y="7" width="8" height="6" rx="1.5" fill="#94A3B8"/><rect x="5" y="16" width="20" height="2" rx="1" fill="#94A3B8"/>',
  credit: '<rect width="38" height="24" rx="4" fill="#15803D"/><text x="19" y="15.4" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="8" font-weight="800" fill="#fff" letter-spacing=".6">GSC</text>',
};
const BRAND_NAMES = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', unknown: 'Card', credit: 'GSC credit' };

export function brandMark(brand = 'unknown', { width = 38 } = {}) {
  const h = Math.round((width * 24) / 38);
  return raw(`<svg class="brand-mark" width="${width}" height="${h}" viewBox="0 0 38 24" role="img" aria-label="${BRAND_NAMES[brand] || 'Card'}">${BRAND_SVGS[brand] || BRAND_SVGS.unknown}</svg>`);
}

/* ---------- Badges, avatars, misc ---------- */
export const badge = (label, tone = 'neutral', { dot = true, iconName } = {}) =>
  html`<span class="badge badge-${tone}">${dot && !iconName ? raw('<span class="badge-dot"></span>') : ''}${iconName ? icon(iconName, { size: 14 }) : ''}${label}</span>`;

export function avatar(user, { size = 40, className = '' } = {}) {
  const name = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Guest';
  if (user?.avatar) {
    return html`<span class="${cx('avatar', className)}" style="--size:${size}px"><img src="${user.avatar}" alt="${name}" width="${size}" height="${size}"></span>`;
  }
  const hue = hashString(name) % 360;
  const initials = `${(user?.firstName || 'G')[0]}${(user?.lastName || '')[0] || ''}`.toUpperCase();
  return html`<span class="${cx('avatar', className)}" style="--size:${size}px;--hue:${hue}" aria-hidden="true">${initials}</span>`;
}

export const spinner = (label = 'Loading') => html`<span class="spinner" role="status" aria-label="${label}"></span>`;

export function emptyState({ iconName = 'inbox', title, text = '', action = '' }) {
  return html`<div class="empty">
    <span class="empty-icon">${icon(iconName, { size: 28 })}</span>
    <h3>${title}</h3>
    ${text ? html`<p>${text}</p>` : ''}
    ${action ? raw(String(action)) : ''}
  </div>`;
}

export function sectionHead({ eyebrow = '', title, text = '', align = 'left', action = '' }) {
  return html`<div class="${cx('section-head', align === 'center' && 'is-center')}">
    <div>
      ${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}
      <h2 class="section-title">${title}</h2>
      ${text ? html`<p class="section-text">${text}</p>` : ''}
    </div>
    ${action ? raw(String(action)) : ''}
  </div>`;
}

/** Inner-page hero banner. */
export function pageHero({ eyebrow = '', title, text = '', crumbs = [], actions = '', image = '', compact = false }) {
  return html`<section class="${cx('page-hero', compact && 'is-compact', image && 'has-image')}">
    ${image ? html`<img class="page-hero-img" src="${image}" alt="" aria-hidden="true">` : ''}
    <div class="container page-hero-inner">
      ${crumbs.length ? html`<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => (i < crumbs.length - 1 ? html`<a href="${c.href}">${c.label}</a>${icon('chevron-right', { size: 14 })}` : html`<span aria-current="page">${c.label}</span>`))}</nav>` : ''}
      ${eyebrow ? html`<p class="eyebrow eyebrow-light">${eyebrow}</p>` : ''}
      <h1 class="page-title">${title}</h1>
      ${text ? html`<p class="page-lead">${text}</p>` : ''}
      ${actions ? html`<div class="page-hero-actions">${raw(String(actions))}</div>` : ''}
    </div>
  </section>`;
}

/* ---------- Form fields ---------- */
export function field({ name, label, type = 'text', value = '', placeholder = '', hint = '', autocomplete = '', inputmode = '', required = false, optional = false, iconName = '', id = '', extra = '', maxlength = '' }) {
  const fid = id || `f-${name.replace(/\./g, '-')}`;
  return html`<div class="field">
    <label class="label" for="${fid}">${label}${optional ? html` <span class="optional">Optional</span>` : ''}</label>
    <div class="${cx('input-wrap', iconName && 'has-icon')}">
      ${iconName ? icon(iconName, { size: 18, className: 'input-icon' }) : ''}
      <input class="input" id="${fid}" name="${name}" type="${type}" value="${value}" placeholder="${placeholder}"${attr('autocomplete', autocomplete)}${attr('inputmode', inputmode)}${attr('required', required)}${attr('maxlength', maxlength)} ${raw(extra)}>
    </div>
    ${hint ? html`<p class="hint">${hint}</p>` : ''}
    <p class="error" data-error-for="${name}"></p>
  </div>`;
}

export function passwordField({ name = 'password', label = 'Password', autocomplete = 'current-password', hint = '', meter = false, id = '', placeholder = '' }) {
  const fid = id || `f-${name}`;
  return html`<div class="field">
    <label class="label" for="${fid}">${label}</label>
    <div class="input-wrap has-icon has-action">
      ${icon('lock', { size: 18, className: 'input-icon' })}
      <input class="input" id="${fid}" name="${name}" type="password" autocomplete="${autocomplete}" placeholder="${placeholder}" required>
      <button type="button" class="input-action" data-toggle-password aria-label="Show password" aria-pressed="false">${icon('eye', { size: 18 })}</button>
    </div>
    ${meter ? html`<div class="pw-meter" data-pw-meter aria-live="polite"><div class="pw-bars"><span></span><span></span><span></span><span></span></div><span class="pw-label">Use 8+ characters with A–Z, a–z and 0–9</span></div>` : ''}
    ${hint ? html`<p class="hint">${hint}</p>` : ''}
    <p class="error" data-error-for="${name}"></p>
  </div>`;
}

export function selectField({ name, label, options, value = '', hint = '', id = '', optional = false }) {
  const fid = id || `f-${name.replace(/\./g, '-')}`;
  return html`<div class="field">
    <label class="label" for="${fid}">${label}${optional ? html` <span class="optional">Optional</span>` : ''}</label>
    <div class="input-wrap select-wrap">
      <select class="input" id="${fid}" name="${name}">
        ${options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o || 'Select…' } : o;
          return html`<option value="${opt.value}"${attr('selected', opt.value === value)}>${opt.label}</option>`;
        })}
      </select>
      ${icon('chevron-down', { size: 18, className: 'select-caret' })}
    </div>
    ${hint ? html`<p class="hint">${hint}</p>` : ''}
    <p class="error" data-error-for="${name}"></p>
  </div>`;
}

export function textareaField({ name, label, value = '', placeholder = '', rows = 3, optional = false, maxlength = 500 }) {
  return html`<div class="field">
    <label class="label" for="f-${name}">${label}${optional ? html` <span class="optional">Optional</span>` : ''}</label>
    <textarea class="input textarea" id="f-${name}" name="${name}" rows="${rows}" maxlength="${maxlength}" placeholder="${placeholder}">${value}</textarea>
    <p class="error" data-error-for="${name}"></p>
  </div>`;
}

export function checkbox({ name, label, checked = false, required = false, id = '', describedBy = '' }) {
  const fid = id || `f-${name}`;
  return html`<div class="field field-check">
    <label class="check" for="${fid}">
      <input type="checkbox" id="${fid}" name="${name}"${attr('checked', checked)}${attr('required', required)}${attr('aria-describedby', describedBy)}>
      <span class="check-box" aria-hidden="true">${icon('check', { size: 14 })}</span>
      <span class="check-label">${raw(String(label))}</span>
    </label>
    <p class="error" data-error-for="${name}"></p>
  </div>`;
}

export function toggle({ name, label, description = '', checked = false }) {
  return html`<label class="toggle-row">
    <span class="toggle-text"><span class="toggle-label">${label}</span>${description ? html`<span class="toggle-desc">${description}</span>` : ''}</span>
    <span class="switch"><input type="checkbox" role="switch" name="${name}"${attr('checked', checked)}><span class="switch-track"><span class="switch-thumb"></span></span></span>
  </label>`;
}

/* ---------- Money ---------- */
export function priceRows(q, { showFeeHint = true } = {}) {
  return html`<dl class="price-rows">
    ${q.lines.map((l) => html`<div class="price-row"><dt><span>${l.label}</span><small>${l.detail}</small></dt><dd>${money(l.amount)}</dd></div>`)}
    ${q.discount ? html`<div class="price-row is-discount"><dt><span>Promo ${q.promo?.code || q.promoCode || ''}</span></dt><dd>−${money(q.discount)}</dd></div>` : ''}
    <div class="price-row is-muted"><dt><span>Sales tax (8.25%)</span></dt><dd>${money(q.tax)}</dd></div>
    <div class="price-row is-muted"><dt><span>Booking fee${showFeeHint ? html` <span class="tip" tabindex="0" data-tip="Covers secure online payment processing. Refunded only if GSC cancels.">${icon('info', { size: 14 })}</span>` : ''}</span></dt><dd>${money(q.fee)}</dd></div>
    <div class="price-row is-total"><dt><span>Total</span></dt><dd>${money(q.total)}</dd></div>
  </dl>`;
}

export const stars5 = (rating) => html`<span class="rating-stars" aria-label="${rating} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => html`<span class="${cx('rs', i <= Math.round(rating) && 'on')}">${icon('star', { size: 16 })}</span>`)}</span>`;

export { esc };
