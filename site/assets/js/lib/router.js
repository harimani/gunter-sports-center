/**
 * Hash router with params, query strings, auth guards, layouts and view lifecycle.
 * A view is { title, render(ctx) → html|Promise<html>, mount(root, ctx) → cleanup? }.
 */
import { bus, EVT } from './bus.js';

const routes = [];
let outlet = null;
let getUser = () => null;
let notFound = null;
let active = { cleanup: null, path: null, key: null };
let renderToken = 0;

function compile(path) {
  const keys = [];
  const pattern = path.replace(/\/:([^/]+)/g, (_, key) => {
    keys.push(key);
    return '/([^/]+)';
  });
  return { regex: new RegExp(`^${pattern}/?$`), keys };
}

export function defineRoutes(list) {
  list.forEach((r) => routes.push({ ...r, ...compile(r.path) }));
}

export function parseHash() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = hash.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs)), raw: hash };
}

export function buildHash(path, query = {}) {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return `#${path}${qs ? `?${qs}` : ''}`;
}

export function navigate(to, { replace = false } = {}) {
  const hash = to.startsWith('#') ? to : `#${to}`;
  if (hash === location.hash || (hash === '#/' && !location.hash)) {
    render();
    return;
  }
  if (replace) {
    history.replaceState(null, '', hash);
    render();
  } else {
    location.hash = hash;
  }
}

/** Update the URL query without re-rendering the current view (shareable filter state). */
export function setQuery(query) {
  const { path } = parseHash();
  history.replaceState(null, '', buildHash(path, query));
}

function match(path) {
  for (const route of routes) {
    const m = path.match(route.regex);
    if (m) {
      const params = {};
      route.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return { route, params };
    }
  }
  return { route: notFound, params: {} };
}

export async function render() {
  const token = ++renderToken;
  const { path, query, raw } = parseHash();
  const { route, params } = match(path);
  const user = getUser();

  if (route.auth && !user) {
    navigate(buildHash('/login', { next: raw }), { replace: true });
    return;
  }
  if (route.guestOnly && user) {
    navigate(query.next || '#/account', { replace: true });
    return;
  }

  const ctx = { path, query, params, user, route };
  try { active.cleanup?.(); } catch (err) { console.error(err); }
  active.cleanup = null;

  let html;
  try {
    html = await route.view.render(ctx);
    if (route.layout) html = route.layout(ctx, html);
  } catch (err) {
    console.error('[router] render failed', err);
    html = `<section class="container section"><div class="empty"><h1>Something went wrong</h1><p>${String(err.message || err)}</p><a class="btn btn-primary" href="#/">Go home</a></div></section>`;
  }
  if (token !== renderToken) return; // a newer navigation won

  const samePage = active.path === path;
  outlet.innerHTML = String(html);
  outlet.classList.remove('view-enter');
  void outlet.offsetWidth; // restart CSS animation
  outlet.classList.add('view-enter');

  const title = typeof route.view.title === 'function' ? route.view.title(ctx) : route.view.title;
  document.title = title ? `${title} · Gunter Sports Center` : 'Gunter Sports Center · Cricket lane booking';

  try {
    active.cleanup = route.view.mount?.(outlet, ctx) || null;
  } catch (err) {
    console.error('[router] mount failed', err);
  }
  active.path = path;

  if (!samePage) {
    window.scrollTo(0, 0);
    const h1 = outlet.querySelector('h1');
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
  }
  bus.emit(EVT.ROUTE, ctx);
}

export function startRouter({ outlet: el, getUser: userFn, notFound: nf }) {
  outlet = el;
  getUser = userFn;
  notFound = nf;
  window.addEventListener('hashchange', render);
  render();
}

export const currentPath = () => parseHash().path;
