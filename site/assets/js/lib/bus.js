/** Minimal pub/sub used for app-wide events (auth changes, data changes, notifications). */
const listeners = new Map();

export const bus = {
  on(event, handler) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(handler);
    return () => listeners.get(event)?.delete(handler);
  },
  emit(event, payload) {
    listeners.get(event)?.forEach((handler) => {
      try { handler(payload); } catch (err) { console.error(`[bus] ${event} handler failed`, err); }
    });
  },
};

/** Well-known event names */
export const EVT = {
  AUTH: 'auth:changed',
  DATA: 'data:changed',
  NOTIFY: 'notifications:changed',
  FLAGS: 'flags:changed',
  ROUTE: 'route:changed',
};
