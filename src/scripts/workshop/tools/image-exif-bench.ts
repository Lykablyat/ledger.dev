import type { WorkshopToolHandle } from '../types';

type OutputFormat = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/avif';

interface ImageJob {
  id: number;
  name: string;
  originalSize: number;
  originalUrl: string;
  outBlob: Blob | null;
  outSize: number;
  outExt: string;
  status: 'pending' | 'done' | 'error';
  file: File;
}

const FORMAT_EXT: Record<OutputFormat, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/avif': 'avif',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripBaseName(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export function createImageExifBench(container: HTMLElement): WorkshopToolHandle {
  const root = document.createElement('div');
  root.className = 'ws-frame ws-img';

  let nextId = 1;
  let jobs: ImageJob[] = [];

  root.innerHTML = `
    <div class="ws-toolbar">
      <div class="ws-btn-row">
        <label class="ws-btn ws-btn--accent" for="ws-img-input">Add Images</label>
        <input id="ws-img-input" type="file" accept="image/*" multiple hidden data-img-input />
        <button type="button" class="ws-btn" data-img-reconvert>Re-encode All</button>
        <button type="button" class="ws-btn ws-btn--accent" data-img-download-all>Download All</button>
        <button type="button" class="ws-btn" data-img-clear>Clear</button>
      </div>
      <div class="ws-controls-inline">
        <label class="ws-field-inline">
          <span>Format</span>
          <select class="ws-select" data-img-format>
            <option value="image/webp">WebP</option>
            <option value="image/jpeg">JPG</option>
            <option value="image/png">PNG</option>
            <option value="image/avif">AVIF</option>
          </select>
        </label>
        <label class="ws-field-inline">
          <span>Quality <strong data-img-q-val>82%</strong></span>
          <input type="range" class="ws-range" min="10" max="100" value="82" data-img-quality />
        </label>
        <label class="ws-field-inline">
          <span>Max W</span>
          <input type="number" class="ws-input ws-input--num" placeholder="orig" min="64" max="8192" step="16" data-img-maxw />
        </label>
        <label class="ws-check-inline" title="Canvas re-encoding cleanly strips GPS & camera EXIF metadata">
          <input type="checkbox" checked data-img-exif />
          <span>Strip EXIF</span>
        </label>
      </div>
    </div>

    <div class="ws-dropzone" data-img-drop>
      <span>Drop PNG, JPG, WebP, or AVIF images here. Re-encoding runs locally via Canvas API and drops EXIF metadata.</span>
    </div>

    <div class="ws-stat ws-img-summary" data-img-summary>0 images</div>
    <div class="ws-img-list" data-img-list></div>
  `;

  const input = root.querySelector<HTMLInputElement>('[data-img-input]')!;
  const dropzone = root.querySelector<HTMLElement>('[data-img-drop]')!;
  const formatSel = root.querySelector<HTMLSelectElement>('[data-img-format]')!;
  const qualityInput = root.querySelector<HTMLInputElement>('[data-img-quality]')!;
  const qualityVal = root.querySelector<HTMLElement>('[data-img-q-val]')!;
  const maxWInput = root.querySelector<HTMLInputElement>('[data-img-maxw]')!;
  const exifCheck = root.querySelector<HTMLInputElement>('[data-img-exif]')!;
  const summaryEl = root.querySelector<HTMLElement>('[data-img-summary]')!;
  const listEl = root.querySelector<HTMLElement>('[data-img-list]')!;

  const encodeOne = async (job: ImageJob) => {
    const format = formatSel.value as OutputFormat;
    const quality = Number(qualityInput.value) / 100;
    const maxW = Number(maxWInput.value) || 0;
    const stripExif = exifCheck.checked;

    job.status = 'pending';
    job.outExt = FORMAT_EXT[format];

    try {
      const bitmap = await createImageBitmap(job.file);
      let targetW = bitmap.width;
      let targetH = bitmap.height;
      if (maxW > 0 && targetW > maxW) {
        targetH = Math.round((bitmap.height * maxW) / targetW);
        targetW = maxW;
      }

      if (!stripExif && format === job.file.type && maxW === 0) {
        job.outBlob = job.file;
        job.outSize = job.file.size;
        job.status = 'done';
        bitmap.close();
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        job.status = 'error';
        return;
      }
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      bitmap.close();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, format, quality)
      );
      if (!blob) {
        job.status = 'error';
        return;
      }
      job.outBlob = blob;
      job.outSize = blob.size;
      job.status = 'done';
    } catch {
      job.status = 'error';
    }
  };

  const render = () => {
    dropzone.hidden = jobs.length > 0;
    const totalIn = jobs.reduce((acc, j) => acc + j.originalSize, 0);
    const totalOut = jobs.reduce((acc, j) => acc + (j.outBlob ? j.outSize : 0), 0);
    const savedPct = totalIn > 0 && totalOut > 0 ? Math.round((1 - totalOut / totalIn) * 100) : 0;
    summaryEl.textContent = jobs.length
      ? `${jobs.length} image${jobs.length === 1 ? '' : 's'} · ${formatBytes(totalIn)} → ${formatBytes(totalOut)} (${savedPct >= 0 ? `-${savedPct}%` : `+${Math.abs(savedPct)}%`})`
      : '0 images';

    listEl.innerHTML = '';
    for (const job of jobs) {
      const row = document.createElement('div');
      row.className = 'ws-img-row';

      const thumb = document.createElement('img');
      thumb.className = 'ws-img-thumb';
      thumb.src = job.originalUrl;
      thumb.alt = job.name;

      const info = document.createElement('div');
      info.className = 'ws-img-info';
      const title = document.createElement('div');
      title.className = 'ws-img-name';
      title.textContent = `${stripBaseName(job.name)}.${job.outExt}`;
      const sizes = document.createElement('div');
      sizes.className = 'ws-stat';
      if (job.status === 'done' && job.outBlob) {
        const diff = Math.round((1 - job.outSize / Math.max(1, job.originalSize)) * 100);
        sizes.textContent = `${formatBytes(job.originalSize)} → ${formatBytes(job.outSize)} (${diff >= 0 ? `-${diff}%` : `+${Math.abs(diff)}%`})${exifCheck.checked ? ' · EXIF stripped' : ''}`;
      } else if (job.status === 'error') {
        sizes.textContent = 'Encoding failed (format may be unsupported in this browser)';
      } else {
        sizes.textContent = 'Processing…';
      }
      info.append(title, sizes);

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'ws-btn-sm ws-btn-sm--accent';
      dlBtn.textContent = 'Download';
      dlBtn.disabled = job.status !== 'done' || !job.outBlob;
      dlBtn.addEventListener('click', () => {
        if (!job.outBlob) return;
        const url = URL.createObjectURL(job.outBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${stripBaseName(job.name)}.${job.outExt}`;
        a.click();
        URL.revokeObjectURL(url);
      });

      row.append(thumb, info, dlBtn);
      listEl.appendChild(row);
    }
  };

  const addFiles = async (files: FileList | File[]) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!valid.length) return;
    const newJobs: ImageJob[] = valid.map((file) => ({
      id: nextId++,
      name: file.name,
      originalSize: file.size,
      originalUrl: URL.createObjectURL(file),
      outBlob: null,
      outSize: 0,
      outExt: FORMAT_EXT[formatSel.value as OutputFormat],
      status: 'pending',
      file,
    }));
    jobs.push(...newJobs);
    render();
    for (const job of newJobs) {
      await encodeOne(job);
      render();
    }
  };

  qualityInput.addEventListener('input', () => {
    qualityVal.textContent = `${qualityInput.value}%`;
  });

  input.addEventListener('change', () => {
    if (input.files) void addFiles(input.files);
    input.value = '';
  });

  root.querySelector('[data-img-reconvert]')!.addEventListener('click', async () => {
    for (const job of jobs) {
      await encodeOne(job);
      render();
    }
  });

  root.querySelector('[data-img-download-all]')!.addEventListener('click', () => {
    for (const job of jobs) {
      if (job.status !== 'done' || !job.outBlob) continue;
      const url = URL.createObjectURL(job.outBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripBaseName(job.name)}.${job.outExt}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  });

  root.querySelector('[data-img-clear]')!.addEventListener('click', () => {
    for (const job of jobs) URL.revokeObjectURL(job.originalUrl);
    jobs = [];
    render();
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
    if (e.dataTransfer?.files?.length) void addFiles(e.dataTransfer.files);
  });

  render();

  return {
    mount() {
      container.replaceChildren(root);
    },
    unmount() {
      root.remove();
    },
  };
}
