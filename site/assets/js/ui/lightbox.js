/** Full-screen gallery lightbox with keyboard + swipe navigation. */
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { lockScroll, unlockScroll } from '../lib/dom.js';

export function openLightbox(items, startIndex = 0) {
  let index = startIndex;
  const previouslyFocused = document.activeElement;
  const el = document.createElement('div');
  el.className = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Photo viewer');
  el.innerHTML = `
    <div class="lb-top">
      <span class="lb-count" aria-live="polite"></span>
      <button type="button" class="lb-btn lb-close" aria-label="Close viewer">${icon('x', { size: 22 })}</button>
    </div>
    <button type="button" class="lb-btn lb-prev" aria-label="Previous photo">${icon('chevron-left', { size: 28 })}</button>
    <figure class="lb-stage"><img class="lb-img" alt=""><figcaption class="lb-cap"></figcaption></figure>
    <button type="button" class="lb-btn lb-next" aria-label="Next photo">${icon('chevron-right', { size: 28 })}</button>`;
  document.body.appendChild(el);
  lockScroll();
  requestAnimationFrame(() => el.classList.add('is-open'));

  const img = el.querySelector('.lb-img');
  const cap = el.querySelector('.lb-cap');
  const count = el.querySelector('.lb-count');

  function show(i) {
    index = (i + items.length) % items.length;
    const it = items[index];
    img.classList.remove('is-loaded');
    img.onload = () => img.classList.add('is-loaded');
    img.src = it.src;
    img.alt = it.caption || '';
    const isVideo = it.kind === 'video';
    cap.innerHTML = `
      <span class="lb-cap-text">${esc(it.caption || '')}</span>
      <a class="lb-source" href="${esc(it.href || '#')}" target="_blank" rel="noopener">
        ${isVideo ? icon('play', { size: 14 }) : icon('external', { size: 14 })}
        ${isVideo ? `Watch on ${esc(it.source)}` : `View on ${esc(it.source)}`}
      </a>`;
    count.textContent = `${index + 1} / ${items.length}`;
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    el.classList.remove('is-open');
    setTimeout(() => {
      el.remove();
      unlockScroll();
      previouslyFocused?.focus?.({ preventScroll: true });
    }, 200);
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(index + 1);
    else if (e.key === 'ArrowLeft') show(index - 1);
  }
  document.addEventListener('keydown', onKey);
  el.querySelector('.lb-close').addEventListener('click', close);
  el.querySelector('.lb-prev').addEventListener('click', () => show(index - 1));
  el.querySelector('.lb-next').addEventListener('click', () => show(index + 1));
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.classList.contains('lb-stage')) close();
  });

  let touchX = null;
  el.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  show(index);
  el.querySelector('.lb-close').focus();
}
