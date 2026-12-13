/** In-app notifications. They stand in for the emails/SMS a production system would send. */
import { db } from './db.js';
import { uid } from '../lib/id.js';
import { bus, EVT } from '../lib/bus.js';

export function notify(userId, { kind = 'info', title, body = '', link = '', createdAt } = {}) {
  const n = db.insert('notifications', {
    id: uid('ntf'),
    userId,
    kind,
    title,
    body,
    link,
    read: false,
    createdAt: createdAt || new Date().toISOString(),
  });
  bus.emit(EVT.NOTIFY, n);
  return n;
}

export const listNotifications = (userId) =>
  db.filter('notifications', (n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const unreadCount = (userId) => db.filter('notifications', (n) => n.userId === userId && !n.read).length;

export function markAllRead(userId) {
  db.filter('notifications', (n) => n.userId === userId && !n.read).forEach((n) => db.update('notifications', n.id, { read: true }));
  bus.emit(EVT.NOTIFY, null);
}

export function markRead(id) {
  db.update('notifications', id, { read: true });
  bus.emit(EVT.NOTIFY, null);
}
