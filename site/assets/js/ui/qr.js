/**
 * QR check-in pass. Lazily loads the MIT-licensed qrcode-generator from jsDelivr;
 * falls back to a readable code block when offline.
 */
const SRC = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
let loader = null;

function loadLib() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onload = () => (window.qrcode ? resolve(window.qrcode) : reject(new Error('qrcode missing')));
      s.onerror = () => {
        loader = null;
        reject(new Error('QR library unavailable'));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

export async function renderQR(el, text) {
  if (!el) return;
  try {
    const qrcode = await loadLib();
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    el.classList.add('is-ready');
  } catch {
    el.innerHTML = `<div class="qr-fallback"><small>Check-in code</small><b>${text.split('|')[0]}</b></div>`;
    el.classList.add('is-fallback');
  }
}
