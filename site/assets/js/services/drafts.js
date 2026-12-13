/** Booking draft + slot hold (survives login/sign-up within the tab). */
import { session } from '../lib/storage.js';
import { facility } from '../config/facility.js';

const KEY = 'draft';

export function saveDraft(selection) {
  const draft = { ...selection, holdExpiresAt: Date.now() + facility.bookingRules.holdMinutes * 60000, savedAt: Date.now() };
  session.set(KEY, draft);
  return draft;
}

export const getDraft = () => session.get(KEY);
export const clearDraft = () => session.remove(KEY);
export const holdRemainingMs = (draft = getDraft()) => Math.max(0, (draft?.holdExpiresAt || 0) - Date.now());

export function renewHold() {
  const d = getDraft();
  return d ? saveDraft(d) : null;
}

/** Booking-page UI state so "Back" restores the same date, duration and players. */
export const getBookState = () => session.get('bookState') || {};
export const setBookState = (patch) => session.set('bookState', { ...getBookState(), ...patch });
