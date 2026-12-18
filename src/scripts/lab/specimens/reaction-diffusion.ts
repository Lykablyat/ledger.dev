import type { LabSpecimenHandle } from '../types';

const GRID_W = 128;
const GRID_H = 64;
const SIZE = GRID_W * GRID_H;
const DU = 1.0;
const DV = 0.5;
const DT = 1.0;
const SUBSTEPS = 7;

interface RdPreset {
  id: string;
  label: string;
  f: number;
  k: number;
}

const PRESETS: readonly RdPreset[] = [
  { id: 'coral', label: 'Coral', f: 0.0545, k: 0.062 },
  { id: 'labyrinth', label: 'Labyrinth', f: 0.029, k: 0.057 },
  { id: 'mitosis', label: 'Mitosis', f: 0.0367, k: 0.0649 },
  { id: 'pulses', label: 'Pulses', f: 0.025, k: 0.06 },
];

const MARKUP = `
<div class="sim-frame" data-sim-rd>
  <div class="sim-header">
    <span class="bench-cell-label">Gray-Scott PDE · 128 × 64 Double-Buffered</span>
    <span class="sim-readout" data-rd-readout>f 0.0545 · k 0.0620</span>
  </div>
  <div class="sim-canvas-wrap sim-canvas-wrap--rd">
    <canvas class="sim-canvas" data-rd-canvas></canvas>
  </div>
  <div class="sim-controls">
    <div class="sim-pill-group" role="group" aria-label="Reaction-diffusion presets">
      ${PRESETS.map(
        (p, i) =>
          `<button type="button" class="sim-pill" data-rd-preset="${p.id}" aria-pressed="${i === 0 ? 'true' : 'false'}">${p.label}</button>`
      ).join('')}
    </div>
    <div class="sim-actions">
      <button type="button" class="sim-action-btn" data-rd-seed>Re-seed</button>
      <button type="button" class="sim-action-btn" data-rd-clear>Clear</button>
    </div>
  </div>
</div>
`;

export function createReactionDiffusion(container: HTMLElement): LabSpecimenHandle {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let u0 = new Float32Array(SIZE);
  let v0 = new Float32Array(SIZE);
  let u1 = new Float32Array(SIZE);
  let v1 = new Float32Array(SIZE);

  const offCanvas = document.createElement('canvas');
  offCanvas.width = GRID_W;
  offCanvas.height = GRID_H;
  const offCtx = offCanvas.getContext('2d')!;
  const imgData = offCtx.createImageData(GRID_W, GRID_H);
  const pixels = imgData.data;

  let activePreset = PRESETS[0];
  let mounted = false;
  let initialized = false;
  let rafId = 0;
  let cleanupFns: Array<() => void> = [];

  let canvas: HTMLCanvasElement | null = null;
  let readoutEl: HTMLElement | null = null;

  const paintSpot = (cx: number, cy: number, radius: number, erase = false) => {
    const r2 = radius * radius;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (dx * dx + dy * dy > r2) continue;
        const x = (cx + dx + GRID_W) % GRID_W;
        const y = (cy + dy + GRID_H) % GRID_H;
        const i = y * GRID_W + x;
        if (erase) {
          u0[i] = 1.0;
          v0[i] = 0.0;
        } else {
          u0[i] = 0.5;
          v0[i] = 0.25 + Math.random() * 0.14;
        }
      }
    }
  };

  const stepOnce = () => {
    const f = activePreset.f;
    const k = activePreset.k;
    const fk = f + k;

    for (let y = 0; y < GRID_H; y += 1) {
      const ym = y === 0 ? GRID_H - 1 : y - 1;
      const yp = y === GRID_H - 1 ? 0 : y + 1;
      const row = y * GRID_W;
      const rowM = ym * GRID_W;
      const rowP = yp * GRID_W;

      for (let x = 0; x < GRID_W; x += 1) {
        const xm = x === 0 ? GRID_W - 1 : x - 1;
        const xp = x === GRID_W - 1 ? 0 : x + 1;
        const i = row + x;

        const u = u0[i];
        const v = v0[i];

        // 9-point isotropic Laplacian
        const lapU =
          (u0[row + xm] + u0[row + xp] + u0[rowM + x] + u0[rowP + x]) * 0.2 +
          (u0[rowM + xm] + u0[rowM + xp] + u0[rowP + xm] + u0[rowP + xp]) * 0.05 -
          u;
        const lapV =
          (v0[row + xm] + v0[row + xp] + v0[rowM + x] + v0[rowP + x]) * 0.2 +
          (v0[rowM + xm] + v0[rowM + xp] + v0[rowP + xm] + v0[rowP + xp]) * 0.05 -
          v;

        const uvv = u * v * v;
        let nu = u + (DU * lapU - uvv + f * (1 - u)) * DT;
        let nv = v + (DV * lapV + uvv - fk * v) * DT;
        if (nu < 0) nu = 0;
        else if (nu > 1) nu = 1;
        if (nv < 0) nv = 0;
        else if (nv > 1) nv = 1;
        u1[i] = nu;
        v1[i] = nv;
      }
    }

    const tu = u0;
    u0 = u1;
    u1 = tu;
    const tv = v0;
    v0 = v1;
    v1 = tv;
  };

  const reseed = (warmupSteps = 120) => {
    u0.fill(1.0);
    v0.fill(0.0);
    // Asymmetric cluster of reagent seeds for rich Turing morphogenesis
    const centers: Array<[number, number, number]> = [
      [64, 32, 6],
      [42, 24, 4],
      [86, 40, 4],
      [48, 44, 3],
      [82, 20, 3],
      [64, 16, 3],
      [64, 48, 3],
    ];
    for (const [cx, cy, r] of centers) {
      paintSpot(cx, cy, r, false);
    }
    for (let s = 0; s < warmupSteps; s += 1) {
      stepOnce();
    }
    initialized = true;
  };

  const renderHeightMap = () => {
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Normalized directional light + half-vector for 3D Phong height-map shading
    const lx = -0.52;
    const ly = -0.62;
    const lz = 0.587;
    const hx = lx;
    const hy = ly;
    const hz = lz + 1.0;
    const hLen = Math.hypot(hx, hy, hz) || 1;
    const nhx = hx / hLen;
    const nhy = hy / hLen;
    const nhz = hz / hLen;

    for (let y = 0; y < GRID_H; y += 1) {
      const ym = y === 0 ? GRID_H - 1 : y - 1;
      const yp = y === GRID_H - 1 ? 0 : y + 1;
      const row = y * GRID_W;
      const rowM = ym * GRID_W;
      const rowP = yp * GRID_W;

      for (let x = 0; x < GRID_W; x += 1) {
        const xm = x === 0 ? GRID_W - 1 : x - 1;
        const xp = x === GRID_W - 1 ? 0 : x + 1;
        const i = row + x;

        const v = v0[i];
        // 4-tap finite-difference gradient normal
        const dx = (v0[row + xp] - v0[row + xm]) * 6.5;
        const dy = (v0[rowP + x] - v0[rowM + x]) * 6.5;
        const invLen = 1.0 / Math.hypot(-dx, -dy, 1.0);
        const nx = -dx * invLen;
        const ny = -dy * invLen;
        const nz = invLen;

        const diff = Math.max(0.0, nx * lx + ny * ly + nz * lz);
        const ndh = Math.max(0.0001, nx * nhx + ny * nhy + nz * nhz);
        const spec = Math.pow(ndh, 28.0); // Guarded pow() base

        // Matte dark slate troughs -> brushed slate ridges -> #E86A17 amber specular crest
        const ridge = Math.min(1.0, Math.max(0.0, (v - 0.08) * 3.1));
        const rim = Math.min(1.0, Math.hypot(dx, dy) * 0.55);

        let r = 13 + ridge * 46 + diff * (22 + ridge * 48) + spec * 185 + rim * ridge * 135;
        let g = 16 + ridge * 50 + diff * (25 + ridge * 38) + spec * 96 + rim * ridge * 58;
        let b = 22 + ridge * 60 + diff * (32 + ridge * 34) + spec * 36 + rim * ridge * 16;

        const p = i * 4;
        pixels[p] = r > 255 ? 255 : r < 0 ? 0 : r;
        pixels[p + 1] = g > 255 ? 255 : g < 0 ? 0 : g;
        pixels[p + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
        pixels[p + 3] = 255;
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offCanvas, 0, 0, canvas.width, canvas.height);
  };

  const syncCanvasSize = () => {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const syncReadout = () => {
    if (readoutEl) {
      readoutEl.textContent = `f ${activePreset.f.toFixed(4)} · k ${activePreset.k.toFixed(4)}`;
    }
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = () => {
    rafId = 0;
    if (!mounted || document.hidden || reducedMotionQuery.matches) return;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      stepOnce();
    }
    renderHeightMap();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!mounted || document.hidden) return;
    syncCanvasSize();
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderHeightMap();
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const toGridCoords = (clientX: number, clientY: number): [number, number] | null => {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const gx = Math.floor(((clientX - rect.left) / rect.width) * GRID_W);
    const gy = Math.floor(((clientY - rect.top) / rect.height) * GRID_H);
    return [Math.max(0, Math.min(GRID_W - 1, gx)), Math.max(0, Math.min(GRID_H - 1, gy))];
  };

  return {
    mount() {
      if (mounted) return;
      mounted = true;
      container.innerHTML = MARKUP;
      cleanupFns = [];

      canvas = container.querySelector<HTMLCanvasElement>('[data-rd-canvas]');
      readoutEl = container.querySelector<HTMLElement>('[data-rd-readout]');
      const presetBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-rd-preset]'));
      const seedBtn = container.querySelector<HTMLButtonElement>('[data-rd-seed]');
      const clearBtn = container.querySelector<HTMLButtonElement>('[data-rd-clear]');

      if (!initialized) reseed(140);

      for (const btn of presetBtns) {
        const onClick = () => {
          const found = PRESETS.find((p) => p.id === btn.dataset.rdPreset);
          if (!found) return;
          activePreset = found;
          for (const b of presetBtns) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          }
          syncReadout();
          reseed(120);
          renderHeightMap();
        };
        btn.addEventListener('click', onClick);
        cleanupFns.push(() => btn.removeEventListener('click', onClick));
      }

      if (seedBtn) {
        const onSeed = () => {
          reseed(120);
          renderHeightMap();
        };
        seedBtn.addEventListener('click', onSeed);
        cleanupFns.push(() => seedBtn.removeEventListener('click', onSeed));
      }

      if (clearBtn) {
        const onClear = () => {
          u0.fill(1.0);
          v0.fill(0.0);
          renderHeightMap();
        };
        clearBtn.addEventListener('click', onClear);
        cleanupFns.push(() => clearBtn.removeEventListener('click', onClear));
      }

      if (canvas) {
        const cv = canvas;
        let painting = false;
        let pointerId = -1;
        let eraseMode = false;

        const onDown = (e: PointerEvent) => {
          painting = true;
          pointerId = e.pointerId;
          eraseMode = e.button === 2 || e.shiftKey;
          cv.setPointerCapture(pointerId);
          const pt = toGridCoords(e.clientX, e.clientY);
          if (pt) {
            paintSpot(pt[0], pt[1], 4, eraseMode);
            if (reducedMotionQuery.matches) renderHeightMap();
          }
        };
        const onMove = (e: PointerEvent) => {
          if (!painting || e.pointerId !== pointerId) return;
          const pt = toGridCoords(e.clientX, e.clientY);
          if (pt) {
            paintSpot(pt[0], pt[1], 4, eraseMode);
            if (reducedMotionQuery.matches) renderHeightMap();
          }
        };
        const onUp = (e: PointerEvent) => {
          if (!painting || e.pointerId !== pointerId) return;
          painting = false;
          if (cv.hasPointerCapture(pointerId)) cv.releasePointerCapture(pointerId);
        };
        const onContext = (e: MouseEvent) => e.preventDefault();

        cv.addEventListener('pointerdown', onDown);
        cv.addEventListener('pointermove', onMove);
        cv.addEventListener('pointerup', onUp);
        cv.addEventListener('pointercancel', onUp);
        cv.addEventListener('contextmenu', onContext);
        cleanupFns.push(() => {
          cv.removeEventListener('pointerdown', onDown);
          cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp);
          cv.removeEventListener('pointercancel', onUp);
          cv.removeEventListener('contextmenu', onContext);
        });
      }

      const onReduced = () => {
        if (mounted) startLoop();
      };
      reducedMotionQuery.addEventListener('change', onReduced);
      cleanupFns.push(() => reducedMotionQuery.removeEventListener('change', onReduced));

      syncReadout();
      startLoop();
    },
    resize() {
      if (!mounted) return;
      syncCanvasSize();
      if (reducedMotionQuery.matches) renderHeightMap();
    },
    unmount() {
      mounted = false;
      stopLoop();
      for (const fn of cleanupFns) fn();
      cleanupFns = [];
      container.replaceChildren();
    },
  };
}
