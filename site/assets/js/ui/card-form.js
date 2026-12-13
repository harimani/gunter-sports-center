/**
 * Card entry with live card preview, auto-formatting, brand detection and test-card shortcuts.
 * cardFormHTML({ prefix, showSave, showDefault }) + mountCardForm(root) → API
 */
import { html, raw } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { brandMark, checkbox } from './components.js';
import { cardBrand, formatCardNumber, formatExpiry, digits, validateCard } from '../lib/validate.js';
import { TEST_CARDS } from '../services/gateway.js';
import { qs, qsa, showFieldErrors } from '../lib/dom.js';

export function cardFormHTML({ prefix = 'card', showSave = false, saveChecked = true, showDefault = false, defaultChecked = false, holder = '', zip = '', preview = true } = {}) {
  const id = (n) => `${prefix}-${n}`;
  return html`<div class="card-form" data-card-form>
    ${preview ? html`<div class="card-preview" aria-hidden="true">
      <div class="card-3d" data-cp>
        <div class="card-face card-front">
          <div class="card-row"><span class="card-chip"></span><span class="card-brand" data-cp-brand>${brandMark('unknown', { width: 54 })}</span></div>
          <div class="card-number" data-cp-number>•••• •••• •••• ••••</div>
          <div class="card-row card-meta">
            <div><small>Card holder</small><span data-cp-name>${holder || 'YOUR NAME'}</span></div>
            <div><small>Expires</small><span data-cp-exp>MM/YY</span></div>
          </div>
        </div>
        <div class="card-face card-back">
          <div class="card-stripe"></div>
          <div class="card-sign"><span></span><b data-cp-cvc>•••</b></div>
          <small class="card-test">TEST MODE · GSC PAY</small>
        </div>
      </div>
    </div>` : ''}
    <div class="card-fields">
      <div class="test-cards">
        <button type="button" class="link-btn" data-test-toggle aria-expanded="false">${icon('sparkles', { size: 15 })} Use a test card</button>
        <div class="test-card-menu" data-test-menu hidden>
          ${TEST_CARDS.map((c, i) => html`<button type="button" class="test-card-item" data-test-card="${i}">${brandMark(c.brand, { width: 30 })}<span><b>${c.number}</b><small>${c.label}</small></span></button>`)}
        </div>
      </div>
      <div class="field">
        <label class="label" for="${id('name')}">Name on card</label>
        <div class="input-wrap has-icon">${icon('user', { size: 18, className: 'input-icon' })}<input class="input" id="${id('name')}" name="name" autocomplete="cc-name" value="${holder}" placeholder="Full name" required></div>
        <p class="error" data-error-for="name"></p>
      </div>
      <div class="field">
        <label class="label" for="${id('number')}">Card number</label>
        <div class="input-wrap has-icon has-brand">${icon('credit-card', { size: 18, className: 'input-icon' })}<input class="input input-mono" id="${id('number')}" name="number" inputmode="numeric" autocomplete="cc-number" placeholder="1234 1234 1234 1234" required><span class="input-brand" data-brand-slot>${brandMark('unknown', { width: 30 })}</span></div>
        <p class="error" data-error-for="number"></p>
      </div>
      <div class="field-row three">
        <div class="field">
          <label class="label" for="${id('exp')}">Expiry</label>
          <input class="input input-mono" id="${id('exp')}" name="expiry" inputmode="numeric" autocomplete="cc-exp" placeholder="MM / YY" required>
          <p class="error" data-error-for="expiry"></p>
        </div>
        <div class="field">
          <label class="label" for="${id('cvc')}">CVC <span class="tip" tabindex="0" data-tip="3 digits on the back (4 on the front for Amex)">${icon('help', { size: 14 })}</span></label>
          <input class="input input-mono" id="${id('cvc')}" name="cvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4" required>
          <p class="error" data-error-for="cvc"></p>
        </div>
        <div class="field">
          <label class="label" for="${id('zip')}">ZIP</label>
          <input class="input input-mono" id="${id('zip')}" name="postalCode" inputmode="numeric" autocomplete="postal-code" placeholder="75058" maxlength="5" value="${zip}" required>
          <p class="error" data-error-for="postalCode"></p>
        </div>
      </div>
      ${showSave ? checkbox({ name: 'saveCard', label: 'Save this card for faster checkout', checked: saveChecked, id: id('save') }) : ''}
      ${showDefault ? checkbox({ name: 'makeDefault', label: 'Make this my default card', checked: defaultChecked, id: id('default') }) : ''}
      <p class="secure-note">${icon('lock', { size: 14 })} Encrypted & tokenized. GSC never stores your full card number.</p>
    </div>
  </div>`;
}

export function mountCardForm(root) {
  const el = qs('[data-card-form]', root);
  const $ = (name) => qs(`[name="${name}"]`, el);
  const number = $('number');
  const expiry = $('expiry');
  const cvc = $('cvc');
  const name = $('name');
  const zip = $('postalCode');
  const cp = qs('[data-cp]', el);
  let brand = cardBrand('');

  const setBrand = () => {
    const next = cardBrand(number.value);
    if (next.id !== brand.id) {
      brand = next;
      qs('[data-brand-slot]', el).innerHTML = String(brandMark(brand.id, { width: 30 }));
      const cpBrand = qs('[data-cp-brand]', el);
      if (cpBrand) cpBrand.innerHTML = String(brandMark(brand.id, { width: 54 }));
      cp?.setAttribute('data-brand', brand.id);
    }
    cvc.maxLength = brand.cvc;
    cvc.placeholder = brand.cvc === 4 ? '1234' : '123';
  };

  const renderPreview = () => {
    if (!cp) return;
    const d = digits(number.value);
    const full = brand.id === 'amex' ? '•••• •••••• •••••' : '•••• •••• •••• ••••';
    let out = '';
    let di = 0;
    for (const ch of full) {
      if (ch === '•') out += d[di++] ?? '•';
      else out += ch;
    }
    qs('[data-cp-number]', el).textContent = out;
    qs('[data-cp-name]', el).textContent = name.value.trim().toUpperCase() || 'YOUR NAME';
    qs('[data-cp-exp]', el).textContent = expiry.value.replace(/\s/g, '') || 'MM/YY';
    qs('[data-cp-cvc]', el).textContent = cvc.value || '•'.repeat(brand.cvc);
  };

  const onNumber = () => {
    const before = number.value;
    const caretAtEnd = number.selectionStart === before.length;
    number.value = formatCardNumber(before);
    if (caretAtEnd) number.setSelectionRange(number.value.length, number.value.length);
    setBrand();
    renderPreview();
  };
  number.addEventListener('input', onNumber);
  expiry.addEventListener('input', (e) => {
    const deleting = e.inputType?.startsWith('delete');
    expiry.value = deleting ? expiry.value : formatExpiry(expiry.value);
    renderPreview();
  });
  cvc.addEventListener('input', () => {
    cvc.value = digits(cvc.value).slice(0, brand.cvc);
    renderPreview();
  });
  zip.addEventListener('input', () => { zip.value = digits(zip.value).slice(0, 5); });
  name.addEventListener('input', renderPreview);
  cvc.addEventListener('focus', () => cp?.classList.add('is-flipped'));
  cvc.addEventListener('blur', () => cp?.classList.remove('is-flipped'));

  // Test card shortcuts
  const toggle = qs('[data-test-toggle]', el);
  const menu = qs('[data-test-menu]', el);
  toggle.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  qsa('[data-test-card]', el).forEach((btn) =>
    btn.addEventListener('click', () => {
      const card = TEST_CARDS[Number(btn.dataset.testCard)];
      number.value = card.number;
      onNumber();
      expiry.value = '12 / 30';
      cvc.value = card.brand === 'amex' ? '1234' : '123';
      if (!name.value.trim()) name.value = 'Test Player';
      if (!zip.value) zip.value = '75058';
      renderPreview();
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      showFieldErrors(el, {});
    }),
  );

  setBrand();
  renderPreview();

  return {
    values: () => ({ number: number.value, expiry: expiry.value, cvc: cvc.value, name: name.value, postalCode: zip.value }),
    options: () => ({ save: qs('[name="saveCard"]', el)?.checked ?? true, makeDefault: qs('[name="makeDefault"]', el)?.checked ?? false }),
    validate() {
      const { errors } = validateCard(this.values());
      showFieldErrors(el, errors);
      return Object.keys(errors).length === 0;
    },
    showErrors: (errors) => showFieldErrors(el, errors),
    focus: () => (name.value ? number : name).focus(),
  };
}

export { raw };
