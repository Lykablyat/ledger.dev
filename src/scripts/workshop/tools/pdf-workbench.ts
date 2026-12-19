import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { WorkshopToolHandle } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface PdfSource {
  id: number;
  name: string;
  bytes: Uint8Array;
}

interface PdfPageItem {
  uid: number;
  sourceId: number;
  sourceName: string;
  pageIndex: number; // 0-based
  rotation: number;  // 0 | 90 | 180 | 270
  selected: boolean;
  thumbUrl: string;
}

export function createPdfWorkbench(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-pdf';

  let nextSourceId = 1;
  let nextPageUid = 1;
  const sources = new Map<number, PdfSource>();
  let pages: PdfPageItem[] = [];
  let dragFromIdx: number | null = null;

  root.innerHTML = `
    <div class="ws-toolbar">
      <div class="ws-btn-row">
        <label class="ws-btn ws-btn--accent" for="ws-pdf-input">Add PDFs</label>
        <input id="ws-pdf-input" type="file" accept="application/pdf" multiple hidden data-pdf-input />
        <button type="button" class="ws-btn" data-pdf-extract>Extract Selected</button>
        <button type="button" class="ws-btn" data-pdf-clear>Clear</button>
      </div>
      <div class="ws-btn-row">
        <input
          type="text"
          class="ws-input ws-input--sm"
          data-pdf-stamp
          placeholder="Watermark / stamp text (optional)"
          aria-label="Watermark or stamp text"
        />
        <button type="button" class="ws-btn ws-btn--accent" data-pdf-export>Export Merged PDF</button>
      </div>
    </div>

    <div class="ws-dropzone" data-pdf-drop>
      <span>Drop one or multiple PDF files here to inspect, reorder, rotate, extract, or stamp.</span>
    </div>

    <div class="ws-pdf-status ws-stat" data-pdf-status>0 files · 0 pages</div>
    <div class="ws-pdf-grid" data-pdf-grid></div>
  `;

  const input = root.querySelector<HTMLInputElement>('[data-pdf-input]')!;
  const dropzone = root.querySelector<HTMLElement>('[data-pdf-drop]')!;
  const grid = root.querySelector<HTMLElement>('[data-pdf-grid]')!;
  const statusEl = root.querySelector<HTMLElement>('[data-pdf-status]')!;
  const stampInput = root.querySelector<HTMLInputElement>('[data-pdf-stamp]')!;
  const extractBtn = root.querySelector<HTMLButtonElement>('[data-pdf-extract]')!;
  const exportBtn = root.querySelector<HTMLButtonElement>('[data-pdf-export]')!;
  const clearBtn = root.querySelector<HTMLButtonElement>('[data-pdf-clear]')!;

  const updateStatus = (extra?: string) => {
    const selCount = pages.filter((p) => p.selected).length;
    const base = `${sources.size} file${sources.size === 1 ? '' : 's'} · ${pages.length} page${pages.length === 1 ? '' : 's'}${selCount ? ` · ${selCount} selected` : ''}`;
    statusEl.textContent = extra ? `${base} — ${extra}` : base;
    dropzone.hidden = pages.length > 0;
  };

  const renderGrid = () => {
    grid.innerHTML = '';
    pages.forEach((page, idx) => {
      const card = document.createElement('div');
      card.className = 'ws-pdf-card';
      card.dataset.selected = page.selected ? 'true' : 'false';
      card.draggable = true;

      card.addEventListener('dragstart', () => {
        dragFromIdx = idx;
        card.dataset.dragging = 'true';
      });
      card.addEventListener('dragend', () => {
        dragFromIdx = null;
        delete card.dataset.dragging;
      });
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
      });
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragFromIdx === null || dragFromIdx === idx) return;
        const [moved] = pages.splice(dragFromIdx, 1);
        pages.splice(idx, 0, moved);
        dragFromIdx = null;
        renderGrid();
      });

      const thumbWrap = document.createElement('button');
      thumbWrap.type = 'button';
      thumbWrap.className = 'ws-pdf-thumb-wrap';
      thumbWrap.title = 'Click to select/deselect page';
      thumbWrap.addEventListener('click', () => {
        page.selected = !page.selected;
        card.dataset.selected = page.selected ? 'true' : 'false';
        updateStatus();
      });

      const img = document.createElement('img');
      img.className = 'ws-pdf-thumb';
      img.src = page.thumbUrl;
      img.alt = `${page.sourceName} page ${page.pageIndex + 1}`;
      img.style.transform = `rotate(${page.rotation}deg)`;
      thumbWrap.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'ws-pdf-meta';
      meta.textContent = `P${idx + 1} · ${page.sourceName} (${page.pageIndex + 1})`;

      const actions = document.createElement('div');
      actions.className = 'ws-pdf-actions';

      const mkBtn = (label: string, title: string, onClick: () => void, cls = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `ws-icon-btn ${cls}`.trim();
        b.textContent = label;
        b.title = title;
        b.addEventListener('click', onClick);
        return b;
      };

      actions.append(
        mkBtn('←', 'Move left', () => {
          if (idx === 0) return;
          [pages[idx - 1], pages[idx]] = [pages[idx], pages[idx - 1]];
          renderGrid();
        }),
        mkBtn('→', 'Move right', () => {
          if (idx === pages.length - 1) return;
          [pages[idx], pages[idx + 1]] = [pages[idx + 1], pages[idx]];
          renderGrid();
        }),
        mkBtn('↻', 'Rotate 90°', () => {
          page.rotation = (page.rotation + 90) % 360;
          img.style.transform = `rotate(${page.rotation}deg)`;
        }),
        mkBtn('×', 'Delete page', () => {
          pages.splice(idx, 1);
          renderGrid();
          updateStatus();
        }, 'ws-icon-btn--danger')
      );

      card.append(thumbWrap, meta, actions);
      grid.appendChild(card);
    });
    updateStatus();
  };

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (files.length === 0) return;

    updateStatus('Rendering thumbnails…');
    for (const file of files) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const sourceId = nextSourceId++;
      sources.set(sourceId, { id: sourceId, name: file.name, bytes });

      try {
        const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
        const pdfDoc = await loadingTask.promise;

        for (let p = 1; p <= pdfDoc.numPages; p++) {
          const pdfPage = await pdfDoc.getPage(p);
          const viewport = pdfPage.getViewport({ scale: 0.36 });
          const c = document.createElement('canvas');
          c.width = Math.ceil(viewport.width);
          c.height = Math.ceil(viewport.height);
          const ctx = c.getContext('2d');
          if (ctx) {
            await pdfPage.render({ canvas: c, canvasContext: ctx, viewport }).promise;
          }
          pages.push({
            uid: nextPageUid++,
            sourceId,
            sourceName: file.name,
            pageIndex: p - 1,
            rotation: 0,
            selected: false,
            thumbUrl: c.toDataURL('image/png'),
          });
        }
        await loadingTask.destroy();
      } catch {
        updateStatus(`Failed to parse ${file.name}`);
      }
    }
    renderGrid();
  };

  const buildAndDownload = async (subset: PdfPageItem[], filename: string) => {
    if (subset.length === 0) {
      updateStatus('No pages to export');
      return;
    }
    updateStatus('Building PDF…');
    const outDoc = await PDFDocument.create();
    const loadedSources = new Map<number, PDFDocument>();
    const stampText = stampInput.value.trim();
    const font = stampText ? await outDoc.embedFont(StandardFonts.HelveticaBold) : null;

    for (const item of subset) {
      let srcDoc = loadedSources.get(item.sourceId);
      if (!srcDoc) {
        const src = sources.get(item.sourceId);
        if (!src) continue;
        srcDoc = await PDFDocument.load(src.bytes);
        loadedSources.set(item.sourceId, srcDoc);
      }
      const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
      if (item.rotation !== 0) {
        const cur = copied.getRotation().angle;
        copied.setRotation(degrees((cur + item.rotation) % 360));
      }
      if (stampText && font) {
        const { width, height } = copied.getSize();
        const fontSize = Math.max(18, Math.min(48, Math.min(width, height) * 0.065));
        copied.drawText(stampText, {
          x: width * 0.12,
          y: height * 0.45,
          size: fontSize,
          font,
          color: rgb(0.91, 0.416, 0.09),
          opacity: 0.28,
          rotate: degrees(30),
        });
      }
      outDoc.addPage(copied);
    }

    const outBytes = await outDoc.save();
    const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    updateStatus(`Exported ${subset.length} page${subset.length === 1 ? '' : 's'}`);
  };

  input.addEventListener('change', () => {
    if (input.files) void addFiles(input.files);
    input.value = '';
  });

  const bindDrop = (el: HTMLElement) => {
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.dataset.drag = 'true';
    });
    el.addEventListener('dragleave', () => {
      delete dropzone.dataset.drag;
    });
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      delete dropzone.dataset.drag;
      if (e.dataTransfer?.files?.length) {
        void addFiles(e.dataTransfer.files);
      }
    });
  };
  bindDrop(root);

  extractBtn.addEventListener('click', () => {
    const selected = pages.filter((p) => p.selected);
    void buildAndDownload(selected, 'extracted.pdf');
  });

  exportBtn.addEventListener('click', () => {
    void buildAndDownload(pages, 'merged.pdf');
  });

  clearBtn.addEventListener('click', () => {
    sources.clear();
    pages = [];
    renderGrid();
  });

  updateStatus();

  return {
    mount() {
      container.replaceChildren(root);
    },
    unmount() {
      root.remove();
    },
  };
}
