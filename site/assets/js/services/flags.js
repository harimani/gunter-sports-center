/** Prototype feature flags (Prototype tools page). */
import { local } from '../lib/storage.js';
import { bus, EVT } from '../lib/bus.js';

const DEFAULTS = {
  previewComingSoon: false, // make Ground & Pickleball bookable to demo the framework
  fastGateway: false, // skip simulated payment latency
};

export const flags = {
  all: () => ({ ...DEFAULTS, ...local.get('flags', {}) }),
  get: (key) => ({ ...DEFAULTS, ...local.get('flags', {}) })[key],
  set(key, value) {
    local.set('flags', { ...local.get('flags', {}), [key]: value });
    bus.emit(EVT.FLAGS, { key, value });
  },
};
