/**
 * Namespaced, failure-tolerant wrappers around localStorage / sessionStorage.
 * Private windows or blocked storage fall back to an in-memory map so the app keeps working.
 */
const NS = 'gsc.v1.';

function makeStore(getBackend) {
  const memory = new Map();
  let backend = null;
  try {
    backend = getBackend();
    const probe = `${NS}__probe`;
    backend.setItem(probe, '1');
    backend.removeItem(probe);
  } catch {
    backend = null;
  }

  return {
    get(key, fallback = null) {
      try {
        const value = backend ? backend.getItem(NS + key) : memory.get(NS + key);
        return value == null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      const json = JSON.stringify(value);
      try {
        if (backend) backend.setItem(NS + key, json);
        else memory.set(NS + key, json);
      } catch (err) {
        console.warn('[storage] write failed, keeping value in memory', err);
        memory.set(NS + key, json);
      }
    },
    remove(key) {
      try { backend ? backend.removeItem(NS + key) : memory.delete(NS + key); } catch { /* ignore */ }
    },
    clearAll() {
      try {
        if (backend) {
          Object.keys(backend).filter((k) => k.startsWith(NS)).forEach((k) => backend.removeItem(k));
        }
      } catch { /* ignore */ }
      memory.clear();
    },
  };
}

export const local = makeStore(() => window.localStorage);
export const session = makeStore(() => window.sessionStorage);
