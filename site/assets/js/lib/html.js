/**
 * Tiny, safe HTML templating.
 *   html`<p>${userInput}</p>`   → interpolations are escaped by default
 *   html`<div>${raw(svg)}</div>` → opt-out for trusted markup
 * Nested html`` results and arrays of them are inserted as-is (already safe).
 */
export class SafeHTML {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

export function raw(value) {
  return value instanceof SafeHTML ? value : new SafeHTML(String(value ?? ''));
}

function stringify(value) {
  if (value == null || value === false || value === true) return '';
  if (value instanceof SafeHTML) return value.value;
  if (Array.isArray(value)) return value.map(stringify).join('');
  return esc(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += stringify(values[i]) + strings[i + 1];
  return new SafeHTML(out);
}

/** Join class names, skipping falsy values: cx('btn', active && 'is-active') */
export function cx(...parts) {
  return parts.flat().filter(Boolean).join(' ');
}

/** Render attribute only when value is truthy: attr('disabled', isBusy) */
export function attr(name, value) {
  if (value === false || value == null) return '';
  if (value === true) return raw(` ${name}`);
  return raw(` ${name}="${esc(value)}"`);
}
