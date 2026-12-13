/** Payment methods (cards + GSC credit) and billing history. */
import { html, raw, cx } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { on, qs, setBusy, downloadText } from '../lib/dom.js';
import { money, signedMoney, dateTime, dateOnly, dateMed } from '../lib/format.js';
import { currentUser, fullName } from '../services/auth.js';
import { listMethods, addCard, setDefaultMethod, removeMethod, walletBalance, walletLedger, transactions, txStatus, isExpired, BRAND_LABEL, GatewayError } from '../services/payments.js';
import { getBooking } from '../services/bookings.js';
import { brandMark, emptyState, badge } from '../ui/components.js';
import { cardFormHTML, mountCardForm } from '../ui/card-form.js';
import { openModal, confirmDialog } from '../ui/modal.js';
import { toast } from '../ui/toast.js';
import { render as rerender, setQuery } from '../lib/router.js';

function cardTile(m, user) {
  const expired = isExpired(m);
  const isDefault = m.id === user.defaultPaymentMethodId;
  return html`<article class="${cx('pay-card', `brand-${m.brand}`, expired && 'is-expired')}">
    <div class="pay-card-face">
      <div class="pc-top">${brandMark(m.brand, { width: 46 })}${isDefault ? html`<span class="pc-default">${icon('check', { size: 12 })}Default</span>` : ''}</div>
      <div class="pc-number">•••• •••• •••• ${m.last4}</div>
      <div class="pc-meta"><span>${m.holderName || fullName(user)}</span><span class="${cx(expired && 'is-bad')}">${expired ? 'Expired ' : ''}${String(m.expMonth).padStart(2, '0')}/${String(m.expYear).slice(-2)}</span></div>
    </div>
    <div class="pay-card-actions">
      <span class="pc-label">${BRAND_LABEL[m.brand]} ${m.funding || 'credit'} · added ${dateOnly(m.createdAt)}</span>
      <div>
        ${!isDefault && !expired ? html`<button type="button" class="btn btn-ghost btn-sm" data-default="${m.id}">Make default</button>` : ''}
        <button type="button" class="icon-btn" data-remove="${m.id}" aria-label="Remove ${BRAND_LABEL[m.brand]} ending ${m.last4}">${icon('trash', { size: 18 })}</button>
      </div>
    </div>
  </article>`;
}

function openAddCard(user, { onSaved } = {}) {
  let api;
  openModal({
    title: 'Add a card',
    subtitle: 'Saved securely for one-tap checkout.',
    size: 'md',
    body: String(html`<form data-add-card novalidate>${cardFormHTML({ prefix: 'add-card', showDefault: true, defaultChecked: listMethods(user.id).length === 0, holder: fullName(user), zip: user.address?.zip || '' })}<p class="form-error" data-form-error role="alert" hidden></p></form>`),
    footer: `<button type="button" class="btn btn-ghost" data-modal-close>Cancel</button><button type="button" class="btn btn-primary" data-save-card>${icon('lock', { size: 16 })}<span>Save card</span></button>`,
    onMount(root, modal) {
      api = mountCardForm(root);
      const form = qs('[data-add-card]', root);
      const save = async () => {
        if (!api.validate()) return;
        const btn = qs('[data-save-card]', root);
        setBusy(btn, true, 'Verifying card…');
        try {
          const rec = await addCard(user.id, api.values(), { save: true, makeDefault: api.options().makeDefault });
          modal.close();
          toast({ title: rec.duplicate ? 'Card updated' : 'Card saved', message: `${BRAND_LABEL[rec.brand]} •••• ${rec.last4} is ready for checkout.`, tone: 'success' });
          onSaved?.(rec);
        } catch (err) {
          setBusy(btn, false);
          if (err instanceof GatewayError && err.fields) api.showErrors(err.fields);
          else {
            const fe = qs('[data-form-error]', form);
            fe.textContent = err.message;
            fe.hidden = false;
          }
        }
      };
      qs('[data-save-card]', root).addEventListener('click', save);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        save();
      });
    },
  });
}

export const paymentMethodsView = {
  title: 'Payment methods',
  render() {
    const user = currentUser();
    const methods = listMethods(user.id);
    const balance = walletBalance(user.id);
    const ledger = walletLedger(user.id).slice(0, 6);
    return html`
      <div class="content-head">
        <div><h2 class="content-title">Payment methods</h2><p class="content-sub">Cards are tokenized by the payment gateway. GSC never stores full card numbers.</p></div>
        <button type="button" class="btn btn-primary" data-add>${icon('plus', { size: 18 })}<span>Add card</span></button>
      </div>

      <section class="wallet">
        <div class="wallet-main">
          <span class="wallet-icon">${icon('wallet', { size: 24 })}</span>
          <div><small>GSC credit balance</small><b>${money(balance)}</b><span>Applied automatically at checkout (you can switch it off).</span></div>
        </div>
        ${ledger.length
          ? html`<ul class="ledger">${ledger.map((l) => html`<li><span>${l.reason}<small>${dateTime(l.createdAt)}</small></span><b class="${cx(l.amount > 0 ? 'is-pos' : 'is-neg')}">${signedMoney(l.amount)}</b></li>`)}</ul>`
          : html`<p class="wallet-empty">Refunds you choose to take as credit, and rain-out refunds, land here instantly.</p>`}
      </section>

      <h3 class="block-title">Saved cards <span class="muted">(${methods.length})</span></h3>
      ${methods.length
        ? html`<div class="pay-card-grid">${methods.map((m) => cardTile(m, user))}
            <button type="button" class="pay-card-add" data-add>${icon('plus', { size: 22 })}<span>Add a card</span></button></div>`
        : emptyState({ iconName: 'credit-card', title: 'No saved cards', text: 'Save a card for one-tap checkout. You can remove it anytime.', action: html`<button type="button" class="btn btn-primary" data-add>Add a card</button>` })}

      <div class="note-box">${icon('shield-check', { size: 18 })}<span><b>How payments work:</b> your card is tokenized (Stripe-style <span class="mono">pm_…</span> token). Checkout creates a payment intent, may ask your bank for 3-D Secure, and refunds go back to the original card.</span></div>`;
  },
  mount(root, ctx) {
    const user = currentUser();
    const offs = [
      on(root, 'click', '[data-add]', () => openAddCard(user, { onSaved: () => rerender() })),
      on(root, 'click', '[data-default]', async (e, b) => {
        setBusy(b, true, 'Saving…');
        await setDefaultMethod(user.id, b.dataset.default);
        toast({ title: 'Default card updated', tone: 'success', duration: 2500 });
        rerender();
      }),
      on(root, 'click', '[data-remove]', async (e, b) => {
        const m = listMethods(user.id).find((x) => x.id === b.dataset.remove);
        const ok = await confirmDialog({
          title: 'Remove this card?',
          message: `${BRAND_LABEL[m.brand]} ending in ${m.last4} will be removed from your account. Past receipts and refunds aren’t affected.`,
          confirmLabel: 'Remove card',
          tone: 'danger',
          icon: 'trash',
        });
        if (!ok) return;
        await removeMethod(user.id, m.id);
        toast({ title: 'Card removed', tone: 'success', duration: 2500 });
        rerender();
      }),
    ];
    if (ctx.query.add === '1') {
      setQuery({});
      setTimeout(() => openAddCard(user, { onSaved: () => rerender() }), 120);
    }
    return () => offs.forEach((off) => off());
  },
};

/* ---------------- Billing history ---------------- */

const KIND = {
  charge: { label: 'Payment', icon: 'credit-card', tone: 'neutral' },
  refund: { label: 'Refund', icon: 'undo', tone: 'success' },
  credit_spend: { label: 'Credit used', icon: 'wallet', tone: 'neutral' },
  credit: { label: 'Credit added', icon: 'sparkles', tone: 'success' },
};
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'charge', label: 'Payments' },
  { id: 'refund', label: 'Refunds' },
  { id: 'credit', label: 'GSC credit' },
];

const methodText = (m) => (m?.type === 'credit' ? 'GSC credit' : `${BRAND_LABEL[m?.brand] || 'Card'} •••• ${m?.last4}`);
const signed = (tx) => (tx.kind === 'refund' || tx.kind === 'credit' ? tx.amount : -tx.amount);

function openTransaction(tx) {
  const st = txStatus(tx);
  const b = tx.bookingId ? getBooking(tx.bookingId) : null;
  openModal({
    title: KIND[tx.kind].label,
    subtitle: dateTime(tx.createdAt),
    size: 'sm',
    body: String(html`<div class="tx-detail">
      <b class="${cx('tx-amount', signed(tx) > 0 && 'is-pos')}">${signedMoney(signed(tx))}</b>
      ${badge(st.label, st.key === 'pending' ? 'warning' : st.key === 'failed' ? 'danger' : 'success')}
      <dl class="kv">
        <div><dt>Description</dt><dd>${tx.description || '—'}</dd></div>
        <div><dt>Method</dt><dd>${methodText(tx.method)}</dd></div>
        ${tx.receiptNumber ? html`<div><dt>Receipt</dt><dd class="mono">${tx.receiptNumber}</dd></div>` : ''}
        ${tx.gatewayRef ? html`<div><dt>Gateway reference</dt><dd class="mono">${tx.gatewayRef}</dd></div>` : ''}
        ${tx.expectedAt ? html`<div><dt>${st.key === 'pending' ? 'Expected by' : 'Arrived'}</dt><dd>${dateMed(tx.expectedAt)}</dd></div>` : ''}
        ${b ? html`<div><dt>Booking</dt><dd><a class="link" href="#/booking/${b.id}">${b.code}</a></dd></div>` : ''}
      </dl>
    </div>`),
    footer: '<button type="button" class="btn btn-primary" data-modal-close>Done</button>',
  });
}

export const billingView = {
  title: 'Billing history',
  render(ctx) {
    const user = currentUser();
    const all = transactions(user.id);
    const filter = FILTERS.find((f) => f.id === ctx.query.filter) || FILTERS[0];
    const list = all.filter((t) => filter.id === 'all' || (filter.id === 'credit' ? t.kind.startsWith('credit') || (t.kind === 'refund' && t.method?.type === 'credit') : t.kind === filter.id));
    const paid = all.filter((t) => t.kind === 'charge' || t.kind === 'credit_spend').reduce((s, t) => s + t.amount, 0);
    const refunded = all.filter((t) => t.kind === 'refund').reduce((s, t) => s + t.amount, 0);
    return html`
      <div class="content-head">
        <div><h2 class="content-title">Billing history</h2><p class="content-sub">Every charge and refund processed through the payment gateway.</p></div>
        <button type="button" class="btn btn-secondary" data-export${raw(all.length ? '' : ' disabled')}>${icon('download', { size: 18 })}<span>Export CSV</span></button>
      </div>
      <div class="sum-tiles">
        <div class="sum-tile"><small>Total paid</small><b>${money(paid)}</b></div>
        <div class="sum-tile"><small>Refunded</small><b class="is-pos">${money(refunded)}</b></div>
        <div class="sum-tile"><small>Net spend</small><b>${money(paid - refunded)}</b></div>
      </div>
      <div class="tabs" role="tablist">
        ${FILTERS.map((f) => html`<a role="tab" class="${cx('tab', f.id === filter.id && 'is-active')}" aria-selected="${f.id === filter.id}" href="#/account/billing?filter=${f.id}">${f.label}</a>`)}
      </div>
      ${list.length
        ? html`<div class="tx-table" aria-label="Transactions">
          <div class="tx-row tx-head" aria-hidden="true"><span>Date</span><span>Description</span><span>Method</span><span>Status</span><span class="ta-r">Amount</span></div>
          ${list.map((tx) => {
            const st = txStatus(tx);
            const k = KIND[tx.kind];
            return html`<button type="button" class="tx-row" data-tx="${tx.id}">
              <span class="tx-date">${dateOnly(tx.createdAt)}</span>
              <span class="tx-desc"><span class="${cx('tx-kind', `k-${tx.kind}`)}">${icon(k.icon, { size: 15 })}</span><span><b>${k.label}</b><small>${tx.description || ''}</small></span></span>
              <span class="tx-method">${brandMark(tx.method?.type === 'credit' ? 'credit' : tx.method?.brand, { width: 30 })}<span>${tx.method?.type === 'credit' ? 'GSC credit' : `•••• ${tx.method?.last4}`}</span></span>
              <span>${badge(st.label, st.key === 'pending' ? 'warning' : st.key === 'failed' ? 'danger' : tx.kind === 'refund' ? 'success' : 'neutral')}</span>
              <span class="${cx('tx-amt ta-r', signed(tx) > 0 && 'is-pos')}">${signedMoney(signed(tx))}</span>
            </button>`;
          })}
        </div>`
        : emptyState({ iconName: 'receipt', title: 'No transactions here', text: 'Payments and refunds will appear once you book.' })}`;
  },
  mount(root) {
    const user = currentUser();
    const offs = [
      on(root, 'click', '[data-tx]', (e, row) => openTransaction(transactions(user.id).find((t) => t.id === row.dataset.tx))),
      on(root, 'click', '[data-export]', () => {
        const rows = [['Date', 'Type', 'Description', 'Method', 'Status', 'Amount (USD)', 'Gateway ref']];
        transactions(user.id).forEach((t) => rows.push([dateTime(t.createdAt), KIND[t.kind].label, t.description || '', methodText(t.method), txStatus(t).label, (signed(t) / 100).toFixed(2), t.gatewayRef || '']));
        const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
        downloadText(`gsc-billing-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
        toast({ title: 'CSV exported', tone: 'success', duration: 2500 });
      }),
    ];
    return () => offs.forEach((off) => off());
  },
};
