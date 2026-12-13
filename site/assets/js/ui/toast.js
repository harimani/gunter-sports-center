import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';

const ICONS = { success: 'check-circle', error: 'x-circle', warning: 'alert', info: 'info' };

/** toast({ title, message, tone: 'success'|'error'|'warning'|'info', duration, action: { label, onClick } }) */
export function toast({ title, message = '', tone = 'info', duration = 4800, action } = {}) {
  const region = document.getElementById('toasts');
  if (!region) return () => {};
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el.innerHTML = `
    <span class="toast-icon">${icon(ICONS[tone] || 'info', { size: 20 })}</span>
    <div class="toast-body">
      <p class="toast-title">${esc(title)}</p>
      ${message ? `<p class="toast-msg">${esc(message)}</p>` : ''}
    </div>
    ${action ? `<button type="button" class="toast-action">${esc(action.label)}</button>` : ''}
    <button type="button" class="toast-close" aria-label="Dismiss notification">${icon('x', { size: 16 })}</button>`;
  region.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));

  let timer;
  const close = () => {
    clearTimeout(timer);
    el.classList.remove('is-in');
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 260);
  };
  el.querySelector('.toast-close').addEventListener('click', close);
  if (action) {
    el.querySelector('.toast-action').addEventListener('click', () => {
      action.onClick?.();
      close();
    });
  }
  const arm = () => { if (duration) timer = setTimeout(close, duration); };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', arm);
  arm();
  return close;
}
