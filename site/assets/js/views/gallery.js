import { html, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on } from '../lib/dom.js';
import { gallery, galleryFilters } from '../config/content.js';
import { facility } from '../config/facility.js';
import { pageHero } from '../ui/components.js';
import { openLightbox } from '../ui/lightbox.js';

const matches = (item, filter) => filter === 'all' || (filter === 'video' ? item.kind === 'video' : item.category === filter);

export const galleryView = {
  title: 'Gallery',
  render(ctx) {
    const filter = galleryFilters.find((f) => f.id === ctx.query.f)?.id || 'all';
    const items = gallery.filter((g) => matches(g, filter));
    return html`
      ${pageHero({
        eyebrow: 'Gallery',
        title: 'Photos & videos',
        text: 'Nets, match days, coaching and the GSC Winter Cup, from our Facebook, Instagram and Google pages.',
        crumbs: [{ href: '#/', label: 'Home' }, { label: 'Gallery' }],
        image: 'assets/img/gallery/ground-boundary.jpg',
      })}
      <section class="section container">
        <div class="filter-bar" role="tablist" aria-label="Filter gallery">
          ${galleryFilters.map((f) => html`<a role="tab" href="#/gallery?f=${f.id}" class="${cx('choice-chip', f.id === filter && 'is-active')}" aria-selected="${f.id === filter}">${f.label}<span class="count">${gallery.filter((g) => matches(g, f.id)).length}</span></a>`)}
        </div>
        <div class="masonry">
          ${items.map((g, i) => html`<button type="button" class="masonry-item" data-open="${i}" aria-label="${g.kind === 'video' ? 'Video' : 'Photo'}: ${g.caption}">
            <img src="${g.src}" alt="${g.caption}" width="${g.w}" height="${g.h}" loading="lazy" decoding="async">
            ${g.kind === 'video' ? html`<span class="play-badge">${icon('play', { size: 18 })}</span>` : ''}
            <span class="masonry-cap"><b>${g.caption}</b><small>${g.source}</small></span>
          </button>`)}
        </div>
        <div class="follow">
          <div><h2>Follow the action</h2><p>New reels from the nets and match days every week.</p></div>
          <div class="follow-actions">
            <a class="btn btn-primary" href="${facility.links.instagram}" target="_blank" rel="noopener">${icon('instagram', { size: 18 })}<span>@gsc.cricket</span></a>
            <a class="btn btn-secondary" href="${facility.links.facebook}" target="_blank" rel="noopener">${icon('facebook', { size: 18 })}<span>Facebook</span></a>
          </div>
        </div>
      </section>`;
  },
  mount(root, ctx) {
    const filter = galleryFilters.find((f) => f.id === ctx.query.f)?.id || 'all';
    const items = gallery.filter((g) => matches(g, filter));
    return on(root, 'click', '[data-open]', (e, b) => openLightbox(items, Number(b.dataset.open)));
  },
};
