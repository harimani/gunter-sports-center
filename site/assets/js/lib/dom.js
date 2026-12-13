export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/**
 * Delegated event listener. Returns an unsubscribe function.
 *   on(root, 'click', '[data-action="save"]', (e, el) => …)
 */
export function on(root, type, selector, handler, options) {
  const listener = (event) => {
    const el = selector ? event.target.closest(selector) : root;
    if (el && root.contains(el)) handler(event, el);
  };
  root.addEventListener(type, listener, options);
  return () => root.removeEventListener(type, listener, options);
}

export function debounce(fn, wait = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let scrollLocks = 0;
export function lockScroll() {
  scrollLocks += 1;
  if (scrollLocks === 1) {
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.setProperty('--scrollbar-comp', `${scrollbar}px`);
    document.documentElement.classList.add('is-locked');
  }
}
export function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.documentElement.classList.remove('is-locked');
}

/** Read a <form> into a plain object (checkboxes → booleans). */
export function formData(form) {
  const data = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') data[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) data[el.name] = el.value; }
    else data[el.name] = el.value.trim();
  }
  return data;
}

/** Show inline field errors produced by validators: { fieldName: 'message' } */
export function showFieldErrors(form, errors = {}) {
  qsa('[data-error-for]', form).forEach((el) => { el.textContent = ''; });
  qsa('.field.has-error', form).forEach((el) => el.classList.remove('has-error'));
  let first = null;
  for (const [name, message] of Object.entries(errors)) {
    const out = qs(`[data-error-for="${name}"]`, form);
    if (out) out.textContent = message;
    const input = form.elements?.[name] || qs(`[name="${name}"]`, form);
    const field = (input?.closest?.('.field')) || out?.closest('.field');
    field?.classList.add('has-error');
    if (input?.setAttribute) input.setAttribute('aria-invalid', 'true');
    if (!first && input?.focus) first = input;
  }
  qsa('[aria-invalid="true"]', form).forEach((el) => { if (!errors[el.name]) el.removeAttribute('aria-invalid'); });
  first?.focus();
  return Object.keys(errors).length === 0;
}

export function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.classList.add('is-loading');
    if (label) button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${label}</span>`;
  } else {
    button.disabled = false;
    button.classList.remove('is-loading');
    if (button.dataset.label) button.innerHTML = button.dataset.label;
  }
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Trigger a file download from a string (ICS, JSON…). */
export function downloadText(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
