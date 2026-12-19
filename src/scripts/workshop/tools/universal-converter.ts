import { PDFDocument } from 'pdf-lib';
import type { WorkshopToolHandle } from '../types';

type PageSize = 'A4' | 'LETTER' | 'FIT';
type ConvMode = 'none' | 'images' | 'doc' | 'slides';

interface ImageItem {
  id: number;
  name: string;
  file: File;
  url: string;
}

const PAGE_DIMS: Record<'A4' | 'LETTER', { w: number; h: number }> = {
  A4: { w: 595.28, h: 841.89 },
  LETTER: { w: 612, h: 792 },
};

function getExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function stripExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvToHtmlTable(csv: string): string {
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .slice(0, 200)
    .map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
  if (rows.length === 0) return '<p>(Empty CSV)</p>';
  const head = rows[0].map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const body = rows
    .slice(1)
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

const MAX_CANVAS_HEIGHT = 14500;

function createPdfBlobUrl(bytes: Uint8Array): string {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('Generated PDF is empty (0 bytes).');
  }
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  if (blob.size === 0) {
    throw new Error('Generated PDF blob is empty (0 bytes).');
  }
  return URL.createObjectURL(blob);
}

function triggerDownloadUrl(filename: string, url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function imageFileToPngBytes(file: File): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  if (file.type === 'image/jpeg') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isJpeg: true };
  }
  if (file.type === 'image/png') {
    return { bytes: new Uint8Array(await file.arrayBuffer()), isJpeg: false };
  }
  // Convert WebP / other browser-decodable formats to PNG via Canvas
  const bitmap = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  const ctx = c.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG conversion failed');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), isJpeg: false };
}

export function createUniversalConverter(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-conv';

  let mode: ConvMode = 'none';
  let outputBaseName = 'converted';
  let images: ImageItem[] = [];
  let nextImgId = 1;
  let slideCount = 0;
  let lastDownloadUrl: string | null = null;
  let revokeTimer = 0;

  root.innerHTML = `
    <div class="ws-toolbar">
      <div class="ws-btn-row">
        <label class="ws-btn ws-btn--accent" for="ws-conv-input">Select File(s)</label>
        <input
          id="ws-conv-input"
          type="file"
          multiple
          accept=".docx,.pptx,.png,.jpg,.jpeg,.webp,.md,.txt,.html,.csv,.json,image/*"
          hidden
          data-conv-input
        />
        <button type="button" class="ws-btn" data-conv-clear>Clear</button>
        <span class="ws-conv-badge">100% Local · Never Uploaded</span>
      </div>
      <div class="ws-btn-row">
        <label class="ws-field-inline" data-conv-size-wrap>
          <span>Page</span>
          <select class="ws-select" data-conv-size>
            <option value="A4">A4</option>
            <option value="LETTER">Letter</option>
            <option value="FIT">Fit to Image</option>
          </select>
        </label>
        <button type="button" class="ws-btn ws-btn--accent" data-conv-export disabled>Export PDF</button>
      </div>
    </div>

    <div class="ws-dropzone" data-conv-drop>
      <span>Drop <strong>.docx</strong>, <strong>.pptx</strong>, <strong>images</strong> (.png/.jpg/.webp), or <strong>text/data</strong> (.md/.txt/.html/.csv/.json) to convert locally to PDF.</span>
    </div>

    <div class="ws-conv-note" data-conv-note hidden></div>
    <div class="ws-conv-preview-wrap" data-conv-preview-wrap hidden>
      <div class="ws-conv-images" data-conv-images hidden></div>
      <div class="ws-conv-paper" data-conv-paper hidden></div>
      <div class="ws-conv-slides" data-conv-slides hidden></div>
    </div>
  `;

  const input = root.querySelector<HTMLInputElement>('[data-conv-input]')!;
  const dropzone = root.querySelector<HTMLElement>('[data-conv-drop]')!;
  const noteEl = root.querySelector<HTMLElement>('[data-conv-note]')!;
  const previewWrap = root.querySelector<HTMLElement>('[data-conv-preview-wrap]')!;
  const imagesEl = root.querySelector<HTMLElement>('[data-conv-images]')!;
  const paperEl = root.querySelector<HTMLElement>('[data-conv-paper]')!;
  const slidesEl = root.querySelector<HTMLElement>('[data-conv-slides]')!;
  const sizeSel = root.querySelector<HTMLSelectElement>('[data-conv-size]')!;
  const sizeWrap = root.querySelector<HTMLElement>('[data-conv-size-wrap]')!;
  const exportBtn = root.querySelector<HTMLButtonElement>('[data-conv-export]')!;
  const clearBtn = root.querySelector<HTMLButtonElement>('[data-conv-clear]')!;

  const clearLastDownload = () => {
    if (revokeTimer) {
      window.clearTimeout(revokeTimer);
      revokeTimer = 0;
    }
    if (lastDownloadUrl) {
      URL.revokeObjectURL(lastDownloadUrl);
      lastDownloadUrl = null;
    }
  };

  const setNote = (text: string | null, downloadLink?: { filename: string; url: string }) => {
    if (!text) {
      noteEl.hidden = true;
      noteEl.textContent = '';
      return;
    }
    noteEl.hidden = false;
    noteEl.innerHTML = '';
    const msg = document.createElement('span');
    msg.textContent = text;
    noteEl.appendChild(msg);

    if (downloadLink) {
      const link = document.createElement('a');
      link.className = 'ws-conv-dl-link';
      link.href = downloadLink.url;
      link.download = downloadLink.filename;
      link.textContent = `Download ${downloadLink.filename}`;
      noteEl.appendChild(link);
    }
  };

  const resetView = () => {
    clearLastDownload();
    for (const img of images) URL.revokeObjectURL(img.url);
    images = [];
    slideCount = 0;
    mode = 'none';
    paperEl.innerHTML = '';
    slidesEl.innerHTML = '';
    imagesEl.innerHTML = '';
    paperEl.hidden = true;
    slidesEl.hidden = true;
    imagesEl.hidden = true;
    previewWrap.hidden = true;
    dropzone.hidden = false;
    exportBtn.disabled = true;
    setNote(null);
  };

  const renderImagesGrid = () => {
    imagesEl.innerHTML = '';
    images.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'ws-pdf-card';

      const wrap = document.createElement('div');
      wrap.className = 'ws-pdf-thumb-wrap';
      const img = document.createElement('img');
      img.className = 'ws-pdf-thumb';
      img.src = item.url;
      img.alt = item.name;
      wrap.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'ws-pdf-meta';
      meta.textContent = `${idx + 1}. ${item.name}`;

      const actions = document.createElement('div');
      actions.className = 'ws-pdf-actions';
      const mk = (label: string, title: string, fn: () => void, cls = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `ws-icon-btn ${cls}`.trim();
        b.textContent = label;
        b.title = title;
        b.addEventListener('click', fn);
        return b;
      };
      actions.append(
        mk('←', 'Move left', () => {
          if (idx === 0) return;
          [images[idx - 1], images[idx]] = [images[idx], images[idx - 1]];
          renderImagesGrid();
        }),
        mk('→', 'Move right', () => {
          if (idx === images.length - 1) return;
          [images[idx], images[idx + 1]] = [images[idx + 1], images[idx]];
          renderImagesGrid();
        }),
        mk('×', 'Remove', () => {
          URL.revokeObjectURL(item.url);
          images.splice(idx, 1);
          if (images.length === 0) resetView();
          else renderImagesGrid();
        }, 'ws-icon-btn--danger')
      );

      card.append(wrap, meta, actions);
      imagesEl.appendChild(card);
    });
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const first = files[0];
    const ext = getExt(first.name);

    // Multi-image mode
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || first.type.startsWith('image/')) {
      if (mode !== 'images') resetView();
      mode = 'images';
      outputBaseName = files.length === 1 ? stripExt(first.name) : 'images-bundle';
      const valid = files.filter((f) => ['png', 'jpg', 'jpeg', 'webp'].includes(getExt(f.name)) || f.type.startsWith('image/'));
      for (const f of valid) {
        images.push({ id: nextImgId++, name: f.name, file: f, url: URL.createObjectURL(f) });
      }
      dropzone.hidden = true;
      previewWrap.hidden = false;
      imagesEl.hidden = false;
      paperEl.hidden = true;
      slidesEl.hidden = true;
      sizeWrap.hidden = false;
      exportBtn.disabled = false;
      renderImagesGrid();
      setNote(`${images.length} image${images.length === 1 ? '' : 's'} ready. Reorder if needed and click Export PDF.`);
      return;
    }

    resetView();
    outputBaseName = stripExt(first.name);
    setNote(`Parsing ${first.name} locally…`);

    try {
      if (ext === 'docx') {
        const [{ default: mammoth }, { default: DOMPurify }] = await Promise.all([
          import('mammoth'),
          import('dompurify'),
        ]);
        const arrayBuffer = await first.arrayBuffer();
        const result = await mammoth.convertToHtml({ arrayBuffer });
        paperEl.innerHTML = DOMPurify.sanitize(result.value);
        paperEl.className = 'ws-conv-paper';
        mode = 'doc';
        dropzone.hidden = true;
        previewWrap.hidden = false;
        paperEl.hidden = false;
        sizeWrap.hidden = false;
        exportBtn.disabled = false;
        const warnCount = result.messages.length;
        setNote(
          warnCount > 0
            ? `DOCX rendered locally (${warnCount} formatting notice${warnCount === 1 ? '' : 's'}; complex Office macros/SmartArt are omitted).`
            : `DOCX rendered locally — ready to export.`
        );
        return;
      }

      if (ext === 'pptx') {
        const { default: JSZip } = await import('jszip');
        const zip = await JSZip.loadAsync(await first.arrayBuffer());
        const slidePaths = Object.keys(zip.files)
          .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
          .sort((a, b) => {
            const na = Number(a.match(/\d+/)?.[0] ?? 0);
            const nb = Number(b.match(/\d+/)?.[0] ?? 0);
            return na - nb;
          });

        if (slidePaths.length === 0) {
          setNote('No readable slides found in this PPTX archive.');
          return;
        }

        const parser = new DOMParser();
        slidesEl.innerHTML = '';
        let omittedMedia = false;

        for (let i = 0; i < slidePaths.length; i++) {
          const xmlText = await zip.files[slidePaths[i]].async('text');
          const doc = parser.parseFromString(xmlText, 'application/xml');
          const paragraphs = Array.from(doc.getElementsByTagName('a:p'));
          const lines = paragraphs
            .map((p) =>
              Array.from(p.getElementsByTagName('a:t'))
                .map((t) => t.textContent ?? '')
                .join('')
                .trim()
            )
            .filter(Boolean);

          if (doc.getElementsByTagName('p:graphicFrame').length > 0) {
            omittedMedia = true;
          }

          const slide = document.createElement('div');
          slide.className = 'ws-conv-slide';
          const num = document.createElement('div');
          num.className = 'ws-conv-slide-num';
          num.textContent = `SLIDE ${i + 1} / ${slidePaths.length}`;
          slide.appendChild(num);

          if (lines.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'ws-conv-slide-empty';
            empty.textContent = '(Visual/non-text slide content)';
            slide.appendChild(empty);
          } else {
            const title = document.createElement('h2');
            title.textContent = lines[0];
            slide.appendChild(title);
            if (lines.length > 1) {
              const ul = document.createElement('ul');
              for (const l of lines.slice(1)) {
                const li = document.createElement('li');
                li.textContent = l;
                ul.appendChild(li);
              }
              slide.appendChild(ul);
            }
          }
          slidesEl.appendChild(slide);
        }

        slideCount = slidePaths.length;
        mode = 'slides';
        dropzone.hidden = true;
        previewWrap.hidden = false;
        slidesEl.hidden = false;
        sizeWrap.hidden = true;
        exportBtn.disabled = false;
        setNote(
          omittedMedia
            ? `${slideCount} slide${slideCount === 1 ? '' : 's'} extracted (SmartArt/embedded charts omitted for offline text-safe export).`
            : `${slideCount} slide${slideCount === 1 ? '' : 's'} extracted locally — ready for landscape PDF export.`
        );
        return;
      }

      // Text / Code / Data
      const text = await first.text();
      if (ext === 'md' || ext === 'markdown') {
        const [{ marked }, { default: DOMPurify }] = await Promise.all([
          import('marked'),
          import('dompurify'),
        ]);
        paperEl.innerHTML = DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true }) as string);
        paperEl.className = 'ws-conv-paper';
      } else if (ext === 'html' || ext === 'htm') {
        const { default: DOMPurify } = await import('dompurify');
        paperEl.innerHTML = DOMPurify.sanitize(text);
        paperEl.className = 'ws-conv-paper';
      } else if (ext === 'csv') {
        paperEl.innerHTML = csvToHtmlTable(text);
        paperEl.className = 'ws-conv-paper ws-conv-paper--mono';
      } else if (ext === 'json') {
        let formatted = text;
        try {
          formatted = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
          // Keep raw text if invalid JSON
        }
        paperEl.innerHTML = `<pre>${escapeHtml(formatted)}</pre>`;
        paperEl.className = 'ws-conv-paper ws-conv-paper--mono';
      } else {
        paperEl.innerHTML = `<pre>${escapeHtml(text)}</pre>`;
        paperEl.className = 'ws-conv-paper ws-conv-paper--mono';
      }

      mode = 'doc';
      dropzone.hidden = true;
      previewWrap.hidden = false;
      paperEl.hidden = false;
      sizeWrap.hidden = false;
      exportBtn.disabled = false;
      setNote(`${first.name} rendered locally — ready to export.`);
    } catch (err) {
      setNote(`Could not parse ${first.name}: ${err instanceof Error ? err.message : 'Unsupported format'}`);
    }
  };

  const exportPdf = async () => {
    if (mode === 'none') return;
    exportBtn.disabled = true;
    const prevLabel = exportBtn.textContent;
    exportBtn.textContent = 'Exporting…';

    try {
      const pdfDoc = await PDFDocument.create();
      const pageSize = sizeSel.value as PageSize;

      if (mode === 'images') {
        for (const item of images) {
          const { bytes, isJpeg } = await imageFileToPngBytes(item.file);
          const embedded = isJpeg ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
          const iw = embedded.width;
          const ih = embedded.height;

          if (pageSize === 'FIT') {
            const page = pdfDoc.addPage([iw, ih]);
            page.drawImage(embedded, { x: 0, y: 0, width: iw, height: ih });
          } else {
            const dims = PAGE_DIMS[pageSize];
            const margin = 24;
            const scale = Math.min((dims.w - margin * 2) / iw, (dims.h - margin * 2) / ih);
            const dw = iw * scale;
            const dh = ih * scale;
            const page = pdfDoc.addPage([dims.w, dims.h]);
            page.drawImage(embedded, {
              x: (dims.w - dw) * 0.5,
              y: (dims.h - dh) * 0.5,
              width: dw,
              height: dh,
            });
          }
        }
      } else if (mode === 'slides') {
        const { default: html2canvas } = await import('html2canvas');
        const slideNodes = Array.from(slidesEl.querySelectorAll<HTMLElement>('.ws-conv-slide'));
        const slideW = 841.89; // A4 landscape pts
        const slideH = 473.56; // 16:9
        for (const node of slideNodes) {
          const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#FFFFFF' });
          const img = await pdfDoc.embedPng(canvas.toDataURL('image/png'));
          const page = pdfDoc.addPage([slideW, slideH]);
          page.drawImage(img, { x: 0, y: 0, width: slideW, height: slideH });
        }
      } else if (mode === 'doc') {
        const { default: html2canvas } = await import('html2canvas');
        const dims = pageSize === 'LETTER' ? PAGE_DIMS.LETTER : PAGE_DIMS.A4;
        const estHeight = Math.max(paperEl.scrollHeight, paperEl.offsetHeight, 1);
        const safeScale = Math.min(2, Math.max(0.5, MAX_CANVAS_HEIGHT / estHeight));
        const canvas = await html2canvas(paperEl, {
          scale: safeScale,
          backgroundColor: '#FFFFFF',
          logging: false,
          useCORS: true,
        });
        if (canvas.width <= 0 || canvas.height <= 0) {
          throw new Error('Rendered document canvas is empty (height exceeded browser limit).');
        }
        const pagePxH = Math.max(1, Math.floor((canvas.width * dims.h) / dims.w));
        const totalSlices = Math.max(1, Math.ceil(canvas.height / pagePxH));

        for (let s = 0; s < totalSlices; s++) {
          const sy = s * pagePxH;
          const sh = Math.min(pagePxH, canvas.height - sy);
          const slice = document.createElement('canvas');
          slice.width = canvas.width;
          slice.height = sh;
          const ctx = slice.getContext('2d');
          if (!ctx) throw new Error('Failed to create PDF slice canvas.');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, slice.width, slice.height);
          ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
          const img = await pdfDoc.embedPng(slice.toDataURL('image/png'));
          const page = pdfDoc.addPage([dims.w, dims.h]);
          const drawH = (sh / canvas.width) * dims.w;
          page.drawImage(img, { x: 0, y: dims.h - drawH, width: dims.w, height: drawH });
        }
      }

      const outBytes = await pdfDoc.save();
      const filename = `${outputBaseName}.pdf`;
      clearLastDownload();
      const url = createPdfBlobUrl(outBytes);
      lastDownloadUrl = url;
      triggerDownloadUrl(filename, url);
      const kb = (outBytes.byteLength / 1024).toFixed(1);
      setNote(`Exported ${filename} (${kb} KB) locally.`, { filename, url });
    } catch (err) {
      setNote(`Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      exportBtn.textContent = prevLabel;
      exportBtn.disabled = false;
    }
  };

  input.addEventListener('change', () => {
    if (input.files) void handleFiles(input.files);
    input.value = '';
  });

  exportBtn.addEventListener('click', () => void exportPdf());
  clearBtn.addEventListener('click', resetView);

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
    if (e.dataTransfer?.files?.length) void handleFiles(e.dataTransfer.files);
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
