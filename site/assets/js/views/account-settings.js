/** Profile, security and notification preferences. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, formData, showFieldErrors, setBusy } from '../lib/dom.js';
import { dateTime, dateOnly, relativeTime } from '../lib/format.js';
import { currentUser, currentSession, updateProfile, changePassword, signWaiver, hasCurrentWaiver, deleteAccount, fullName } from '../services/auth.js';
import { listNotifications, markAllRead, markRead } from '../services/notifications.js';
import { field, selectField, passwordField, toggle, avatar, badge, emptyState } from '../ui/components.js';
import { openModal } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { showWaiver } from './auth.js';
import { waiver } from '../config/policies.js';
import { navigate, render as rerender } from '../lib/router.js';

const ROLES = ['', 'Batter', 'Bowler', 'All-rounder', 'Wicket-keeper', 'Parent / guardian', 'Coach', 'Team captain'];
const HANDS = ['', 'Right-hand bat', 'Left-hand bat'];
const BOWLING = ['', 'Right-arm fast', 'Right-arm medium', 'Right-arm off-spin', 'Right-arm leg-spin', 'Left-arm fast', 'Left-arm medium', 'Left-arm orthodox', 'Left-arm wrist-spin', 'Doesn’t bowl'];
const LEVELS = ['', 'Beginner', 'Intermediate', 'Advanced', 'Elite / representative'];
const STATES = ['TX', 'OK', 'AR', 'LA', 'NM', 'Other'];

const opts = (list, empty = 'Select…') => list.map((v) => ({ value: v, label: v || empty }));

/** Center-crop + resize an image file to a square data URL. */
function readAvatar(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('Image must be under 8 MB.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Couldn’t read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('That image couldn’t be opened.'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function saveSection(form, patchFn, successMsg) {
  const user = currentUser();
  const btn = qs('button[type="submit"]', form);
  setBusy(btn, true, 'Saving…');
  try {
    await updateProfile(user.id, patchFn(formData(form)));
    showFieldErrors(form, {});
    toast({ title: successMsg, tone: 'success', duration: 2500 });
    form.dataset.dirty = '';
  } catch (err) {
    if (err.fields) showFieldErrors(form, err.fields);
    else toast({ title: 'Couldn’t save', message: err.message, tone: 'error' });
  } finally {
    setBusy(btn, false);
  }
}

export const profileView = {
  title: 'Profile',
  render() {
    const u = currentUser();
    return html`
      <div class="content-head"><div><h2 class="content-title">Profile</h2><p class="content-sub">Keep your details current so we can reach you about bookings and weather.</p></div></div>

      <section class="panel avatar-panel">
        <div data-avatar>${avatar(u, { size: 88 })}</div>
        <div>
          <h3>${fullName(u)}</h3>
          <p class="muted">JPG or PNG, cropped to a square. Shown on your account and bookings.</p>
          <div class="avatar-actions">
            <label class="btn btn-secondary btn-sm">${icon('camera', { size: 16 })}<span>Upload photo</span><input type="file" accept="image/*" data-avatar-input hidden></label>
            ${u.avatar ? html`<button type="button" class="btn btn-ghost btn-sm" data-avatar-remove>Remove</button>` : ''}
          </div>
        </div>
      </section>

      <form class="panel form-panel" data-form="personal" novalidate>
        <div class="panel-head"><h3>${icon('user', { size: 18 })}Personal details</h3></div>
        <div class="field-row">
          ${field({ name: 'firstName', label: 'First name', value: u.firstName, autocomplete: 'given-name' })}
          ${field({ name: 'lastName', label: 'Last name', value: u.lastName, autocomplete: 'family-name' })}
        </div>
        <div class="field-row">
          ${field({ name: 'email', label: 'Email', type: 'email', value: u.email, autocomplete: 'email', iconName: 'mail' })}
          ${field({ name: 'phone', label: 'Mobile', type: 'tel', value: u.phone, autocomplete: 'tel-national', iconName: 'smartphone' })}
        </div>
        <div class="field-row three">
          ${field({ name: 'address.city', label: 'City', value: u.address?.city || '', autocomplete: 'address-level2', optional: true })}
          ${selectField({ name: 'address.state', label: 'State', value: u.address?.state || 'TX', options: STATES })}
          ${field({ name: 'address.zip', label: 'ZIP', value: u.address?.zip || '', inputmode: 'numeric', autocomplete: 'postal-code', maxlength: 10, optional: true })}
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save details</button></div>
      </form>

      <form class="panel form-panel" data-form="player" novalidate>
        <div class="panel-head"><h3>${icon('cricket', { size: 18 })}Player profile</h3><span class="muted">Helps coaches set up the lane & machine</span></div>
        <div class="field-row">
          ${selectField({ name: 'role', label: 'Role', value: u.player?.role || '', options: opts(ROLES) })}
          ${selectField({ name: 'level', label: 'Level', value: u.player?.level || '', options: opts(LEVELS) })}
        </div>
        <div class="field-row">
          ${selectField({ name: 'battingHand', label: 'Batting', value: u.player?.battingHand || '', options: opts(HANDS) })}
          ${selectField({ name: 'bowlingStyle', label: 'Bowling', value: u.player?.bowlingStyle || '', options: opts(BOWLING) })}
        </div>
        ${field({ name: 'club', label: 'Club / team / academy', value: u.player?.club || '', optional: true, iconName: 'users' })}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save player profile</button></div>
      </form>

      <form class="panel form-panel" data-form="emergency" novalidate>
        <div class="panel-head"><h3>${icon('shield', { size: 18 })}Emergency contact</h3><span class="muted">Required for junior players</span></div>
        <div class="field-row">
          ${field({ name: 'emergencyContact.name', label: 'Full name', value: u.emergencyContact?.name || '', autocomplete: 'off' })}
          ${field({ name: 'emergencyContact.phone', label: 'Phone', type: 'tel', value: u.emergencyContact?.phone || '', autocomplete: 'off', iconName: 'phone' })}
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save contact</button></div>
      </form>`;
  },
  mount(root) {
    const offs = [
      on(root, 'submit', '[data-form="personal"]', (e, form) => {
        e.preventDefault();
        saveSection(form, (d) => ({ firstName: d.firstName, lastName: d.lastName, email: d.email, phone: d.phone, address: { city: d['address.city'], state: d['address.state'], zip: d['address.zip'] } }), 'Personal details saved');
      }),
      on(root, 'submit', '[data-form="player"]', (e, form) => {
        e.preventDefault();
        saveSection(form, (d) => ({ player: { role: d.role, level: d.level, battingHand: d.battingHand, bowlingStyle: d.bowlingStyle, club: d.club } }), 'Player profile saved');
      }),
      on(root, 'submit', '[data-form="emergency"]', (e, form) => {
        e.preventDefault();
        saveSection(form, (d) => ({ emergencyContact: { name: d['emergencyContact.name'], phone: d['emergencyContact.phone'] } }), 'Emergency contact saved');
      }),
      on(root, 'change', '[data-avatar-input]', async (e, input) => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await readAvatar(file);
          await updateProfile(currentUser().id, { avatar: dataUrl });
          toast({ title: 'Photo updated', tone: 'success', duration: 2500 });
          rerender();
        } catch (err) {
          toast({ title: 'Upload failed', message: err.message, tone: 'error' });
        }
      }),
      on(root, 'click', '[data-avatar-remove]', async () => {
        await updateProfile(currentUser().id, { avatar: null });
        toast({ title: 'Photo removed', tone: 'success', duration: 2500 });
        rerender();
      }),
    ];
    return () => offs.forEach((off) => off());
  },
};

function deviceLabel(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'device';
  return `${browser} on ${os}`;
}

export const securityView = {
  title: 'Security',
  render() {
    const u = currentUser();
    const s = currentSession();
    const ok = hasCurrentWaiver(u);
    return html`
      <div class="content-head"><div><h2 class="content-title">Security</h2><p class="content-sub">Password, sessions, waiver and account controls.</p></div></div>

      <form class="panel form-panel" data-form="password" novalidate>
        <div class="panel-head"><h3>${icon('key', { size: 18 })}Change password</h3>${u.passwordChangedAt ? html`<span class="muted">Last changed ${dateOnly(u.passwordChangedAt)}</span>` : ''}</div>
        <input class="sr-only" type="email" autocomplete="username" value="${u.email}" tabindex="-1" aria-hidden="true" readonly>
        ${passwordField({ name: 'current', label: 'Current password', autocomplete: 'current-password', id: 'sec-current' })}
        ${passwordField({ name: 'next', label: 'New password', autocomplete: 'new-password', meter: true, id: 'sec-next' })}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Update password</button></div>
      </form>

      <section class="panel">
        <div class="panel-head"><h3>${icon('smartphone', { size: 18 })}Active sessions</h3></div>
        <ul class="sessions">
          <li><span class="session-icon">${icon('smartphone', { size: 18 })}</span><span><b>${deviceLabel(s?.device)}</b><small>This device · signed in ${dateTime(s?.createdAt)} · ${s?.remember ? 'remembered' : 'until you close the tab'}</small></span>${badge('Current', 'success')}</li>
        </ul>
        <button type="button" class="btn btn-ghost btn-sm" data-signout-others>${icon('log-out', { size: 16 })}<span>Sign out of all other devices</span></button>
      </section>

      <section class="panel">
        <div class="panel-head"><h3>${icon('shield-check', { size: 18 })}Facility waiver</h3>${ok ? badge('Signed', 'success', { iconName: 'check' }) : badge('Action needed', 'warning')}</div>
        <p class="muted">${ok ? `Version ${u.waiver.version} signed by ${u.waiver.signedBy} on ${dateOnly(u.waiver.signedAt)}.` : `A new waiver (v${waiver.version}) needs your signature before your next booking.`}</p>
        <div class="form-actions start">
          <button type="button" class="btn btn-secondary btn-sm" data-view-waiver>View waiver</button>
          ${ok ? '' : html`<button type="button" class="btn btn-primary btn-sm" data-sign-waiver>Sign now</button>`}
        </div>
      </section>

      <section class="panel danger-zone">
        <div class="panel-head"><h3>${icon('alert', { size: 18 })}Delete account</h3></div>
        <p class="muted">Permanently delete your profile, saved cards and credit. Booking records are kept, anonymized, for accounting. Cancel upcoming bookings first.</p>
        <button type="button" class="btn btn-danger-outline" data-delete>${icon('trash', { size: 16 })}<span>Delete my account</span></button>
      </section>`;
  },
  mount(root) {
    const offs = [
      on(root, 'submit', '[data-form="password"]', async (e, form) => {
        e.preventDefault();
        const btn = qs('button[type="submit"]', form);
        setBusy(btn, true, 'Updating…');
        try {
          await changePassword(currentUser().id, { current: form.current.value, next: form.next.value });
          form.reset();
          showFieldErrors(form, {});
          toast({ title: 'Password updated', tone: 'success' });
        } catch (err) {
          showFieldErrors(form, { [err.field || 'current']: err.message });
        } finally {
          setBusy(btn, false);
        }
      }),
      on(root, 'click', '[data-signout-others]', () => toast({ title: 'Other sessions signed out', message: 'Only this device stays signed in.', tone: 'success' })),
      on(root, 'click', '[data-view-waiver]', showWaiver),
      on(root, 'click', '[data-sign-waiver]', async () => {
        await signWaiver(currentUser().id);
        toast({ title: 'Waiver signed', tone: 'success' });
        rerender();
      }),
      on(root, 'click', '[data-delete]', () => {
        openModal({
          title: 'Delete your account?',
          subtitle: 'This can’t be undone.',
          size: 'sm',
          body: String(html`<form data-delete-form novalidate>
            ${passwordField({ name: 'password', label: 'Confirm your password', id: 'del-password' })}
            ${field({ name: 'confirm', label: 'Type DELETE to confirm', id: 'del-confirm', autocomplete: 'off' })}
            <p class="form-error" data-form-error role="alert" hidden></p>
          </form>`),
          footer: `<button type="button" class="btn btn-ghost" data-modal-close>Keep account</button><button type="button" class="btn btn-danger" data-confirm-delete>Delete account</button>`,
          onMount(m, modal) {
            const form = qs('[data-delete-form]', m);
            qs('[data-confirm-delete]', m).addEventListener('click', async (ev) => {
              const btn = ev.currentTarget;
              if (form.confirm.value.trim() !== 'DELETE') {
                showFieldErrors(form, { confirm: 'Type DELETE in capitals to confirm.' });
                return;
              }
              setBusy(btn, true, 'Deleting…');
              try {
                await deleteAccount(currentUser().id, form.password.value);
                modal.close();
                toast({ title: 'Account deleted', message: 'Sorry to see you go.', tone: 'info' });
                navigate('/');
              } catch (err) {
                setBusy(btn, false);
                if (err.field) showFieldErrors(form, { [err.field]: err.message });
                else {
                  const fe = qs('[data-form-error]', form);
                  fe.textContent = err.message;
                  fe.hidden = false;
                }
              }
            });
          },
        });
      }),
    ];
    return () => offs.forEach((off) => off());
  },
};

const NOTIF_ICON = { booking: 'calendar-check', cancel: 'calendar-x', weather: 'rain', reminder: 'bell', welcome: 'sparkles', security: 'shield-check', info: 'info' };

export const notificationsView = {
  title: 'Notifications',
  render() {
    const u = currentUser();
    const items = listNotifications(u.id);
    const p = u.prefs || {};
    return html`
      <div class="content-head"><div><h2 class="content-title">Notifications</h2><p class="content-sub">Choose how we keep you posted.</p></div></div>
      <section class="panel" data-prefs>
        <div class="panel-head"><h3>${icon('sliders', { size: 18 })}Preferences</h3><span class="muted" data-saved-hint></span></div>
        ${toggle({ name: 'emailReminders', label: 'Email reminders', description: 'Confirmation, receipt and a reminder 24 hours before each session.', checked: p.emailReminders })}
        ${toggle({ name: 'smsReminders', label: 'Text reminders', description: `SMS to ${u.phone} 2 hours before you play.`, checked: p.smsReminders })}
        ${toggle({ name: 'weatherAlerts', label: 'Weather & rain-out alerts', description: 'Instant alerts if lanes close and your refund is issued.', checked: p.weatherAlerts })}
        ${toggle({ name: 'marketing', label: 'News & offers', description: 'Camps, tournaments, new facilities and promo codes.', checked: p.marketing })}
      </section>
      <section class="panel">
        <div class="panel-head"><h3>${icon('inbox', { size: 18 })}Inbox</h3>${items.some((n) => !n.read) ? html`<button type="button" class="link-btn" data-mark-all-read>Mark all read</button>` : ''}</div>
        ${items.length
          ? html`<ul class="inbox">${items.map((n) => html`<li><a href="${n.link || '#/account'}" class="${cx('notif', !n.read && 'is-unread')}" data-read="${n.id}">
              <span class="${cx('notif-icon', `k-${n.kind}`)}">${icon(NOTIF_ICON[n.kind] || 'info', { size: 18 })}</span>
              <span class="notif-text"><b>${n.title}</b><span>${n.body}</span><small>${relativeTime(n.createdAt)} · ${dateTime(n.createdAt)}</small></span>
            </a></li>`)}</ul>`
          : emptyState({ iconName: 'inbox', title: 'No notifications yet' })}
      </section>`;
  },
  mount(root) {
    const offs = [
      on(root, 'change', '[data-prefs] input[type="checkbox"]', async (e, input) => {
        const u = currentUser();
        await updateProfile(u.id, { prefs: { [input.name]: input.checked } });
        const hint = qs('[data-saved-hint]', root);
        hint.textContent = 'Saved ✓';
        setTimeout(() => { hint.textContent = ''; }, 1800);
      }),
      on(root, 'click', '[data-mark-all-read]', () => {
        markAllRead(currentUser().id);
        rerender();
      }),
      on(root, 'click', '[data-read]', (e, a) => markRead(a.dataset.read)),
    ];
    return () => offs.forEach((off) => off());
  },
};

export { raw };
