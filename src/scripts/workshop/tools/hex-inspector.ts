import type { WorkshopToolHandle } from '../types';

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 24;
const BYTES_PER_PAGE = BYTES_PER_ROW * ROWS_PER_PAGE;

interface Signature {
  label: string;
  offset: number;
  bytes: readonly number[];
}

const MAGIC_SIGNATURES: readonly Signature[] = [
  { label: 'PNG image', offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { label: 'JPEG image', offset: 0, bytes: [0xff, 0xd8, 0xff] },
  { label: 'GIF image', offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] },
  { label: 'WebP image', offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  { label: 'PDF document', offset: 0, bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { label: 'ELF binary (Linux/Unix)', offset: 0, bytes: [0x7f, 0x45, 0x4c, 0x46] },
  { label: 'PE/MZ executable (Windows)', offset: 0, bytes: [0x4d, 0x5a] },
  { label: 'WebAssembly module', offset: 0, bytes: [0x00, 0x61, 0x73, 0x6d] },
  { label: 'ZIP / DOCX / JAR / APK', offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] },
  { label: 'GZIP archive', offset: 0, bytes: [0x1f, 0x8b] },
  { label: '7-Zip archive', offset: 0, bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { label: 'SQLite 3 database', offset: 0, bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66] },
  { label: 'MP3 audio (ID3)', offset: 0, bytes: [0x49, 0x44, 0x33] },
  { label: 'FLAC audio', offset: 0, bytes: [0x66, 0x4c, 0x61, 0x43] },
];

function detectSignature(bytes: Uint8Array): string {
  for (const sig of MAGIC_SIGNATURES) {
    if (bytes.length < sig.offset + sig.bytes.length) continue;
    let match = true;
    for (let i = 0; i < sig.bytes.length; i++) {
      if (bytes[sig.offset + i] !== sig.bytes[i]) {
        match = false;
        break;
      }
    }
    if (match) return sig.label;
  }
  return 'Unknown / raw data';
}

function computeEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  // Sample up to 1 MB evenly for instant responsiveness on huge files
  const maxSamples = 1024 * 1024;
  const step = bytes.length > maxSamples ? Math.floor(bytes.length / maxSamples) : 1;
  const counts = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < bytes.length; i += step) {
    counts[bytes[i]]++;
    total++;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / total;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function entropyHint(e: number): string {
  if (e >= 7.5) return 'very high (likely encrypted / compressed)';
  if (e >= 6.0) return 'high (compressed / binary)';
  if (e >= 4.0) return 'medium (structured binary / text)';
  return 'low (plain text / sparse)';
}

function formatHexPage(bytes: Uint8Array, page: number): string {
  const start = page * BYTES_PER_PAGE;
  const end = Math.min(bytes.length, start + BYTES_PER_PAGE);
  const lines: string[] = [];
  for (let offset = start; offset < end; offset += BYTES_PER_ROW) {
    const addr = offset.toString(16).toUpperCase().padStart(8, '0');
    let hex = '';
    let ascii = '';
    for (let i = 0; i < BYTES_PER_ROW; i++) {
      const idx = offset + i;
      if (idx < end) {
        const b = bytes[idx];
        hex += b.toString(16).toUpperCase().padStart(2, '0') + ' ';
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hex += '   ';
        ascii += ' ';
      }
      if (i === 7) hex += ' ';
    }
    lines.push(`${addr}  ${hex} |${ascii}|`);
  }
  return lines.join('\n');
}

export function createHexInspector(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-hex';

  let currentBytes: Uint8Array | null = null;
  let currentName = '';
  let page = 0;
  let totalPages = 0;

  root.innerHTML = `
    <div class="ws-toolbar">
      <div class="ws-btn-row">
        <label class="ws-btn ws-btn--accent" for="ws-hex-input">Inspect File</label>
        <input id="ws-hex-input" type="file" hidden data-hex-input />
        <button type="button" class="ws-btn" data-hex-prev disabled>← Prev</button>
        <span class="ws-stat" data-hex-page>Page 0 / 0</span>
        <button type="button" class="ws-btn" data-hex-next disabled>Next →</button>
      </div>
      <div class="ws-btn-row">
        <input type="text" class="ws-input ws-input--num" data-hex-jump placeholder="offset 0x" aria-label="Jump to hex offset" />
        <button type="button" class="ws-btn-sm" data-hex-go>Go</button>
      </div>
    </div>

    <div class="ws-dropzone" data-hex-drop>
      <span>Drop any local file to inspect its paginated Hex + ASCII dump, magic bytes, and Shannon entropy.</span>
    </div>

    <div class="ws-hex-meta" data-hex-meta hidden>
      <div><span class="ws-pane-label">File</span> <strong data-hex-name>—</strong></div>
      <div><span class="ws-pane-label">Size</span> <strong data-hex-size>—</strong></div>
      <div><span class="ws-pane-label">Magic</span> <strong data-hex-sig>—</strong></div>
      <div><span class="ws-pane-label">Entropy</span> <strong data-hex-entropy>—</strong></div>
    </div>

    <pre class="ws-hex-dump" data-hex-dump hidden></pre>
  `;

  const input = root.querySelector<HTMLInputElement>('[data-hex-input]')!;
  const dropzone = root.querySelector<HTMLElement>('[data-hex-drop]')!;
  const metaEl = root.querySelector<HTMLElement>('[data-hex-meta]')!;
  const dumpEl = root.querySelector<HTMLElement>('[data-hex-dump]')!;
  const nameEl = root.querySelector<HTMLElement>('[data-hex-name]')!;
  const sizeEl = root.querySelector<HTMLElement>('[data-hex-size]')!;
  const sigEl = root.querySelector<HTMLElement>('[data-hex-sig]')!;
  const entropyEl = root.querySelector<HTMLElement>('[data-hex-entropy]')!;
  const pageEl = root.querySelector<HTMLElement>('[data-hex-page]')!;
  const prevBtn = root.querySelector<HTMLButtonElement>('[data-hex-prev]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-hex-next]')!;
  const jumpInput = root.querySelector<HTMLInputElement>('[data-hex-jump]')!;
  const goBtn = root.querySelector<HTMLButtonElement>('[data-hex-go]')!;

  const renderPage = () => {
    if (!currentBytes) {
      dropzone.hidden = false;
      metaEl.hidden = true;
      dumpEl.hidden = true;
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      pageEl.textContent = 'Page 0 / 0';
      return;
    }
    dropzone.hidden = true;
    metaEl.hidden = false;
    dumpEl.hidden = false;
    dumpEl.textContent = formatHexPage(currentBytes, page);
    pageEl.textContent = `Page ${page + 1} / ${totalPages}`;
    prevBtn.disabled = page <= 0;
    nextBtn.disabled = page >= totalPages - 1;
  };

  const loadFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    currentBytes = new Uint8Array(buf);
    currentName = file.name;
    page = 0;
    totalPages = Math.max(1, Math.ceil(currentBytes.length / BYTES_PER_PAGE));

    const sig = detectSignature(currentBytes);
    const entropy = computeEntropy(currentBytes);

    nameEl.textContent = currentName;
    sizeEl.textContent = `${currentBytes.length.toLocaleString()} bytes`;
    sigEl.textContent = sig;
    entropyEl.textContent = `${entropy.toFixed(3)} bits/byte (${entropyHint(entropy)})`;
    renderPage();
  };

  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) void loadFile(file);
    input.value = '';
  });

  prevBtn.addEventListener('click', () => {
    if (page > 0) {
      page--;
      renderPage();
    }
  });
  nextBtn.addEventListener('click', () => {
    if (page < totalPages - 1) {
      page++;
      renderPage();
    }
  });

  goBtn.addEventListener('click', () => {
    if (!currentBytes) return;
    const raw = jumpInput.value.trim().toLowerCase().replace(/^0x/, '');
    const offset = parseInt(raw, 16);
    if (Number.isNaN(offset) || offset < 0) return;
    page = Math.min(totalPages - 1, Math.floor(offset / BYTES_PER_PAGE));
    renderPage();
  });

  root.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.dataset.drag = 'true';
  });
  root.addEventListener('dragleave', () => {
    delete dropzone.dataset.drag;
  });
  root.addEventListener('drop', (e) => {
    e.preventDefault();
    delete dropzone.dataset.drag;
    const file = e.dataTransfer?.files?.[0];
    if (file) void loadFile(file);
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
