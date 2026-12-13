/**
 * Prototype "database": JSON collections persisted to localStorage.
 * In Phase 2 these become server tables; services keep the same function signatures.
 */
import { local } from '../lib/storage.js';
import { bus, EVT } from '../lib/bus.js';

export const SCHEMA_VERSION = 1;
const PREFIX = 'db.';
const cache = new Map();

function rows(name) {
  if (!cache.has(name)) cache.set(name, local.get(PREFIX + name, []));
  return cache.get(name);
}

function persist(name, op, record) {
  local.set(PREFIX + name, cache.get(name));
  bus.emit(EVT.DATA, { name, op, record });
}

export const db = {
  all: (name) => rows(name).slice(),
  get: (name, id) => rows(name).find((r) => r.id === id) || null,
  find: (name, pred) => rows(name).find(pred) || null,
  filter: (name, pred) => rows(name).filter(pred),

  insert(name, record) {
    rows(name).push(record);
    persist(name, 'insert', record);
    return record;
  },

  update(name, id, patch) {
    const list = rows(name);
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) return null;
    list[i] = typeof patch === 'function' ? patch(structuredClone(list[i])) : { ...list[i], ...patch };
    persist(name, 'update', list[i]);
    return list[i];
  },

  remove(name, id) {
    const list = rows(name);
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) return false;
    const [record] = list.splice(i, 1);
    persist(name, 'remove', record);
    return true;
  },

  removeWhere(name, pred) {
    const list = rows(name);
    const keep = list.filter((r) => !pred(r));
    cache.set(name, keep);
    persist(name, 'remove', null);
    return list.length - keep.length;
  },

  meta: {
    get: (key, fallback = null) => local.get(`meta.${key}`, fallback),
    set: (key, value) => local.set(`meta.${key}`, value),
  },

  /** Wipe every collection (Prototype tools → Reset). */
  reset() {
    local.clearAll();
    cache.clear();
    bus.emit(EVT.DATA, { name: '*', op: 'reset' });
  },
};

/** Keep multiple open tabs in sync. */
window.addEventListener('storage', (e) => {
  if (!e.key || !e.key.startsWith('gsc.v1.')) return;
  const key = e.key.slice('gsc.v1.'.length);
  if (key.startsWith(PREFIX)) cache.delete(key.slice(PREFIX.length));
  bus.emit(EVT.DATA, { name: key, op: 'external' });
  if (key === 'session') bus.emit(EVT.AUTH, null);
});

/** Simulated network latency so loading states are visible and realistic. */
export const latency = (min = 250, max = 600) =>
  new Promise((resolve) => setTimeout(resolve, min + Math.random() * (max - min)));
