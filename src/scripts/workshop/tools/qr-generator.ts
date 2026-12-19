import QRCode from 'qrcode';
import type { WorkshopToolHandle } from '../types';

type QrMode = 'text' | 'wifi' | 'vcard';
type QrEcLevel = 'L' | 'M' | 'Q' | 'H';

function downloadDataUrl(filename: string, url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

export function createQrGenerator(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-qr';

  let mode: QrMode = 'text';
  let lastSvg = '';

  root.innerHTML = `
    <div class="ws-qr-left">
      <div class="ws-tablist" role="tablist">
        <button type="button" role="tab" class="ws-tab" data-qr-mode="text" aria-selected="true">URL / Text</button>
        <button type="button" role="tab" class="ws-tab" data-qr-mode="wifi" aria-selected="false">Wi-Fi</button>
        <button type="button" role="tab" class="ws-tab" data-qr-mode="vcard" aria-selected="false">vCard</button>
      </div>

      <div class="ws-qr-fields" data-qr-panel="text">
        <label class="ws-field">
          <span class="ws-pane-label">Payload</span>
          <textarea class="ws-textarea" data-qr-text spellcheck="false" placeholder="https://lykablyat.github.io/ledger.dev/">https://lykablyat.github.io/ledger.dev/</textarea>
        </label>
      </div>

      <div class="ws-qr-fields" data-qr-panel="wifi" hidden>
        <label class="ws-field">
          <span class="ws-pane-label">Network Name (SSID)</span>
          <input type="text" class="ws-input" data-qr-ssid placeholder="MyNetwork" />
        </label>
        <label class="ws-field">
          <span class="ws-pane-label">Password</span>
          <input type="text" class="ws-input" data-qr-pass placeholder="secret" />
        </label>
        <label class="ws-field">
          <span class="ws-pane-label">Encryption</span>
          <select class="ws-select" data-qr-enc>
            <option value="WPA">WPA / WPA2 / WPA3</option>
            <option value="WEP">WEP</option>
            <option value="nopass">Open (none)</option>
          </select>
        </label>
      </div>

      <div class="ws-qr-fields" data-qr-panel="vcard" hidden>
        <label class="ws-field">
          <span class="ws-pane-label">Full Name</span>
          <input type="text" class="ws-input" data-qr-vc-name placeholder="Emre Düzcan" />
        </label>
        <label class="ws-field">
          <span class="ws-pane-label">Email</span>
          <input type="email" class="ws-input" data-qr-vc-email placeholder="name@example.com" />
        </label>
        <label class="ws-field">
          <span class="ws-pane-label">Phone</span>
          <input type="tel" class="ws-input" data-qr-vc-phone placeholder="+90..." />
        </label>
        <label class="ws-field">
          <span class="ws-pane-label">URL</span>
          <input type="url" class="ws-input" data-qr-vc-url placeholder="https://..." />
        </label>
      </div>

      <div class="ws-btn-row ws-qr-ec-row">
        <span class="ws-pane-label">Error Correction</span>
        <div class="ws-seg">
          <button type="button" class="ws-btn-sm" data-qr-ec="L" aria-pressed="false">L</button>
          <button type="button" class="ws-btn-sm" data-qr-ec="M" aria-pressed="true">M</button>
          <button type="button" class="ws-btn-sm" data-qr-ec="Q" aria-pressed="false">Q</button>
          <button type="button" class="ws-btn-sm" data-qr-ec="H" aria-pressed="false">H</button>
        </div>
      </div>
    </div>

    <div class="ws-qr-right">
      <div class="ws-qr-preview" data-qr-preview></div>
      <div class="ws-btn-row">
        <button type="button" class="ws-btn ws-btn--accent" data-qr-dl-svg>Download SVG</button>
        <button type="button" class="ws-btn" data-qr-dl-png>Download PNG</button>
      </div>
      <div class="ws-stat ws-qr-raw" data-qr-status>Ready</div>
    </div>
  `;

  let ecLevel: QrEcLevel = 'M';

  const modeTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-qr-mode]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-qr-panel]'));
  const ecBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-qr-ec]'));
  const previewEl = root.querySelector<HTMLElement>('[data-qr-preview]')!;
  const statusEl = root.querySelector<HTMLElement>('[data-qr-status]')!;

  const textIn = root.querySelector<HTMLTextAreaElement>('[data-qr-text]')!;
  const ssidIn = root.querySelector<HTMLInputElement>('[data-qr-ssid]')!;
  const passIn = root.querySelector<HTMLInputElement>('[data-qr-pass]')!;
  const encIn = root.querySelector<HTMLSelectElement>('[data-qr-enc]')!;
  const vcName = root.querySelector<HTMLInputElement>('[data-qr-vc-name]')!;
  const vcEmail = root.querySelector<HTMLInputElement>('[data-qr-vc-email]')!;
  const vcPhone = root.querySelector<HTMLInputElement>('[data-qr-vc-phone]')!;
  const vcUrl = root.querySelector<HTMLInputElement>('[data-qr-vc-url]')!;

  const getPayload = (): string => {
    if (mode === 'text') return textIn.value || ' ';
    if (mode === 'wifi') {
      const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
      return `WIFI:T:${encIn.value};S:${esc(ssidIn.value)};P:${esc(passIn.value)};;`;
    }
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${vcName.value}`,
      vcEmail.value ? `EMAIL:${vcEmail.value}` : '',
      vcPhone.value ? `TEL:${vcPhone.value}` : '',
      vcUrl.value ? `URL:${vcUrl.value}` : '',
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const renderQr = async () => {
    const payload = getPayload();
    try {
      lastSvg = await QRCode.toString(payload, {
        type: 'svg',
        errorCorrectionLevel: ecLevel,
        margin: 2,
        color: { dark: '#0E1116', light: '#EEF1F4' },
      });
      previewEl.innerHTML = lastSvg;
      statusEl.textContent = `${payload.length} chars · EC ${ecLevel}`;
    } catch {
      statusEl.textContent = 'Payload too large for selected EC level.';
    }
  };

  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      mode = tab.dataset.qrMode as QrMode;
      modeTabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
      panels.forEach((p) => {
        p.hidden = p.dataset.qrPanel !== mode;
      });
      void renderQr();
    });
  });

  ecBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      ecLevel = btn.dataset.qrEc as QrEcLevel;
      ecBtns.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      void renderQr();
    });
  });

  root.querySelectorAll('input, textarea, select').forEach((el) => {
    el.addEventListener('input', () => void renderQr());
    el.addEventListener('change', () => void renderQr());
  });

  root.querySelector('[data-qr-dl-svg]')!.addEventListener('click', () => {
    if (!lastSvg) return;
    const blob = new Blob([lastSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    downloadDataUrl('workshop-qr.svg', url);
    URL.revokeObjectURL(url);
  });

  root.querySelector('[data-qr-dl-png]')!.addEventListener('click', async () => {
    try {
      const dataUrl = await QRCode.toDataURL(getPayload(), {
        errorCorrectionLevel: ecLevel,
        margin: 2,
        width: 1024,
        color: { dark: '#0E1116', light: '#FFFFFF' },
      });
      downloadDataUrl('workshop-qr.png', dataUrl);
    } catch {
      statusEl.textContent = 'Failed to export PNG.';
    }
  });

  void renderQr();

  return {
    mount() {
      container.replaceChildren(root);
    },
    unmount() {
      root.remove();
    },
  };
}
