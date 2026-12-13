/**
 * Accessible modal dialogs: focus trap, Escape to close, scroll lock, stacking,
 * and a bottom-sheet presentation on small screens (CSS).
 */
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { lockScroll, unlockScroll } from '../lib/dom.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let counter = 0;

/**
 * openModal({ title, body, footer, size: 'sm'|'md'|'lg'|'xl', dismissible, className, onMount(root, api), onClose })
 * body/footer: html string or SafeHTML. Returns { root, close, setBody }.
 */
export function openModal({ title = '', subtitle = '', body = '', footer = '', size = 'md', dismissible = true, className = '', onMount, onClose, hideHeader = false } = {}) {
  const host = document.getElementById('modals');
  const id = `modal-${++counter}`;
  const previouslyFocused = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = `modal-backdrop ${className}`;
  backdrop.innerHTML = `
    <div class="modal modal-${size}" role="dialog" aria-modal="true" ${title ? `aria-labelledby="${id}-title"` : 'aria-label="Dialog"'}>
      ${hideHeader ? '' : `
      <header class="modal-head">
        <div>
          ${title ? `<h2 class="modal-title" id="${id}-title">${esc(title)}</h2>` : ''}
          ${subtitle ? `<p class="modal-subtitle">${esc(subtitle)}</p>` : ''}
        </div>
        ${dismissible ? `<button type="button" class="icon-btn modal-close" data-modal-close aria-label="Close dialog">${icon('x', { size: 20 })}</button>` : ''}
      </header>`}
      <div class="modal-body">${String(body)}</div>
      ${footer ? `<footer class="modal-foot">${String(footer)}</footer>` : ''}
    </div>`;
  host.appendChild(backdrop);
  lockScroll();
  requestAnimationFrame(() => backdrop.classList.add('is-open'));

  const modal = backdrop.querySelector('.modal');
  let closed = false;

  function close(result) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    backdrop.classList.remove('is-open');
    backdrop.classList.add('is-closing');
    setTimeout(() => {
      backdrop.remove();
      unlockScroll();
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus?.({ preventScroll: true });
    }, 200);
    onClose?.(result);
  }

  function onKey(e) {
    if (!host.lastElementChild || host.lastElementChild !== backdrop) return; // only top-most modal
    if (e.key === 'Escape' && dismissible) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      const items = [...modal.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop && dismissible) close();
  });
  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-modal-close]')) close();
  });

  const api = {
    root: modal,
    close,
    setBody(html) {
      modal.querySelector('.modal-body').innerHTML = String(html);
    },
  };
  onMount?.(modal, api);
  setTimeout(() => {
    const body = modal.querySelector('.modal-body');
    const inputs = [...body.querySelectorAll('input:not([type="hidden"]):not([disabled]):not([type="checkbox"]):not([type="radio"]), select, textarea')];
    const target =
      modal.querySelector('[autofocus]') ||
      inputs.find((el) => !el.value) ||
      inputs[0] ||
      body.querySelector(FOCUSABLE) ||
      modal.querySelector(FOCUSABLE);
    target?.focus({ preventScroll: true });
  }, 30);
  return api;
}

/** confirmDialog({ title, message, confirmLabel, cancelLabel, tone }) → Promise<boolean> */
export function confirmDialog({ title, message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'primary', icon: iconName } = {}) {
  return new Promise((resolve) => {
    let result = false;
    openModal({
      title,
      size: 'sm',
      className: 'is-confirm',
      body: `
        ${iconName ? `<div class="confirm-icon tone-${tone}">${icon(iconName, { size: 24 })}</div>` : ''}
        <p class="confirm-msg">${esc(message)}</p>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-modal-close>${esc(cancelLabel)}</button>
        <button type="button" class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" data-confirm autofocus>${esc(confirmLabel)}</button>`,
      onMount(root, api) {
        root.querySelector('[data-confirm]').addEventListener('click', () => {
          result = true;
          api.close(true);
        });
      },
      onClose: () => resolve(result),
    });
  });
}
