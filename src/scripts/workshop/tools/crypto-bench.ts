import type { WorkshopToolHandle } from '../types';

type CryptoTab = 'jwt' | 'encode' | 'hash' | 'json';

function base64UrlDecode(str: string): string {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function bytesToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

function stringToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToString(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function stringToHex(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');
}

function hexToString(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) throw new Error('Odd hex length');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return new TextDecoder().decode(bytes);
}

export function createCryptoBench(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-crypto';

  root.innerHTML = `
    <div class="ws-tablist" role="tablist">
      <button type="button" role="tab" class="ws-tab" data-crypto-tab="jwt" aria-selected="true">JWT Decoder</button>
      <button type="button" role="tab" class="ws-tab" data-crypto-tab="encode" aria-selected="false">Base64 / Hex / URL</button>
      <button type="button" role="tab" class="ws-tab" data-crypto-tab="hash" aria-selected="false">SHA-256 / 512</button>
      <button type="button" role="tab" class="ws-tab" data-crypto-tab="json" aria-selected="false">JSON Format</button>
    </div>

    <div class="ws-tab-panel" data-panel="jwt">
      <textarea class="ws-textarea" data-jwt-in placeholder="Paste a JWT (header.payload.signature)…" spellcheck="false"></textarea>
      <div class="ws-stat" data-jwt-status>Paste a token to inspect header, payload & expiration.</div>
      <div class="ws-split-2">
        <div>
          <div class="ws-pane-label">Header</div>
          <pre class="ws-code-out" data-jwt-header>{}</pre>
        </div>
        <div>
          <div class="ws-pane-label">Payload</div>
          <pre class="ws-code-out" data-jwt-payload>{}</pre>
        </div>
      </div>
    </div>

    <div class="ws-tab-panel" data-panel="encode" hidden>
      <textarea class="ws-textarea" data-enc-in placeholder="Enter text, Base64, Hex, or URL-encoded string…" spellcheck="false"></textarea>
      <div class="ws-btn-row">
        <button type="button" class="ws-btn-sm" data-enc-op="b64e">Base64 Enc</button>
        <button type="button" class="ws-btn-sm" data-enc-op="b64d">Base64 Dec</button>
        <button type="button" class="ws-btn-sm" data-enc-op="hexe">Hex Enc</button>
        <button type="button" class="ws-btn-sm" data-enc-op="hexd">Hex Dec</button>
        <button type="button" class="ws-btn-sm" data-enc-op="urle">URL Enc</button>
        <button type="button" class="ws-btn-sm" data-enc-op="urld">URL Dec</button>
      </div>
      <pre class="ws-code-out" data-enc-out></pre>
    </div>

    <div class="ws-tab-panel" data-panel="hash" hidden>
      <div class="ws-btn-row">
        <label class="ws-btn ws-btn--accent" for="ws-hash-file">Hash Local File</label>
        <input id="ws-hash-file" type="file" hidden data-hash-file />
        <span class="ws-stat" data-hash-file-name>Or type text below (Web Crypto API)</span>
      </div>
      <textarea class="ws-textarea" data-hash-in placeholder="Type text to hash with SHA-256 & SHA-512…" spellcheck="false"></textarea>
      <div class="ws-hash-results">
        <div>
          <div class="ws-pane-label">SHA-256</div>
          <pre class="ws-code-out ws-code-out--sm" data-hash-256>—</pre>
        </div>
        <div>
          <div class="ws-pane-label">SHA-512</div>
          <pre class="ws-code-out ws-code-out--sm" data-hash-512>—</pre>
        </div>
      </div>
    </div>

    <div class="ws-tab-panel" data-panel="json" hidden>
      <textarea class="ws-textarea" data-json-in placeholder='{"hello":"workshop"}' spellcheck="false"></textarea>
      <div class="ws-btn-row">
        <button type="button" class="ws-btn-sm ws-btn-sm--accent" data-json-op="pretty">Format (2 spaces)</button>
        <button type="button" class="ws-btn-sm" data-json-op="minify">Minify</button>
        <span class="ws-stat" data-json-status></span>
      </div>
      <pre class="ws-code-out" data-json-out></pre>
    </div>
  `;

  // Tabs
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-crypto-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'));
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.cryptoTab as CryptoTab;
      tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
      panels.forEach((p) => {
        p.hidden = p.dataset.panel !== target;
      });
    });
  });

  // JWT Decoder
  const jwtIn = root.querySelector<HTMLTextAreaElement>('[data-jwt-in]')!;
  const jwtStatus = root.querySelector<HTMLElement>('[data-jwt-status]')!;
  const jwtHeader = root.querySelector<HTMLElement>('[data-jwt-header]')!;
  const jwtPayload = root.querySelector<HTMLElement>('[data-jwt-payload]')!;
  jwtIn.addEventListener('input', () => {
    const raw = jwtIn.value.trim();
    if (!raw) {
      jwtStatus.textContent = 'Paste a token to inspect header, payload & expiration.';
      jwtHeader.textContent = '{}';
      jwtPayload.textContent = '{}';
      return;
    }
    const parts = raw.split('.');
    if (parts.length < 2) {
      jwtStatus.textContent = 'Invalid JWT format (expected at least 2 dot-separated segments).';
      return;
    }
    try {
      const headerObj = JSON.parse(base64UrlDecode(parts[0]));
      const payloadObj = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
      jwtHeader.textContent = JSON.stringify(headerObj, null, 2);
      jwtPayload.textContent = JSON.stringify(payloadObj, null, 2);
      if (typeof payloadObj.exp === 'number') {
        const expMs = payloadObj.exp * 1000;
        const expired = Date.now() > expMs;
        jwtStatus.textContent = `${expired ? 'EXPIRED' : 'VALID'} · exp ${new Date(expMs).toISOString()}`;
      } else {
        jwtStatus.textContent = 'Decoded (no exp claim present).';
      }
    } catch {
      jwtStatus.textContent = 'Failed to decode JWT segments.';
    }
  });

  // Base64 / Hex / URL
  const encIn = root.querySelector<HTMLTextAreaElement>('[data-enc-in]')!;
  const encOut = root.querySelector<HTMLElement>('[data-enc-out]')!;
  root.querySelectorAll<HTMLButtonElement>('[data-enc-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = encIn.value;
      try {
        switch (btn.dataset.encOp) {
          case 'b64e': encOut.textContent = stringToBase64(val); break;
          case 'b64d': encOut.textContent = base64ToString(val); break;
          case 'hexe': encOut.textContent = stringToHex(val); break;
          case 'hexd': encOut.textContent = hexToString(val); break;
          case 'urle': encOut.textContent = encodeURIComponent(val); break;
          case 'urld': encOut.textContent = decodeURIComponent(val); break;
        }
      } catch (err) {
        encOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid input'}`;
      }
    });
  });

  // Hasher (Web Crypto API)
  const hashIn = root.querySelector<HTMLTextAreaElement>('[data-hash-in]')!;
  const hashFile = root.querySelector<HTMLInputElement>('[data-hash-file]')!;
  const hashFileName = root.querySelector<HTMLElement>('[data-hash-file-name]')!;
  const hash256 = root.querySelector<HTMLElement>('[data-hash-256]')!;
  const hash512 = root.querySelector<HTMLElement>('[data-hash-512]')!;

  const computeHashes = async (data: BufferSource) => {
    const [d256, d512] = await Promise.all([
      crypto.subtle.digest('SHA-256', data),
      crypto.subtle.digest('SHA-512', data),
    ]);
    hash256.textContent = bytesToHex(d256);
    hash512.textContent = bytesToHex(d512);
  };

  hashIn.addEventListener('input', () => {
    hashFileName.textContent = 'Hashing text input (Web Crypto API)';
    const bytes = new TextEncoder().encode(hashIn.value);
    void computeHashes(bytes);
  });

  hashFile.addEventListener('change', async () => {
    const file = hashFile.files?.[0];
    if (!file) return;
    hashFileName.textContent = `File: ${file.name} (${file.size.toLocaleString()} bytes)`;
    const buf = await file.arrayBuffer();
    await computeHashes(buf);
    hashFile.value = '';
  });

  // JSON Formatter / Minifier
  const jsonIn = root.querySelector<HTMLTextAreaElement>('[data-json-in]')!;
  const jsonOut = root.querySelector<HTMLElement>('[data-json-out]')!;
  const jsonStatus = root.querySelector<HTMLElement>('[data-json-status]')!;
  root.querySelectorAll<HTMLButtonElement>('[data-json-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        const parsed = JSON.parse(jsonIn.value);
        jsonOut.textContent =
          btn.dataset.jsonOp === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
        jsonStatus.textContent = 'Valid JSON';
      } catch (err) {
        jsonStatus.textContent = err instanceof Error ? err.message : 'Invalid JSON';
      }
    });
  });

  return {
    mount() {
      container.replaceChildren(root);
    },
    unmount() {
      root.remove();
    },
  };
}
