import type { LabSpecimenHandle } from '../types';

const COLS = 20;
const ROWS = 11;
const RELAX_ITERS = 5;
const TEAR_FACTOR = 2.45;
const GRAVITY = 880;
const DAMPING = 0.99;

interface NodePt {
  x: number;
  y: number;
  ox: number;
  oy: number;
  pinned: boolean;
}

interface Link {
  a: number;
  b: number;
  rest: number;
  active: boolean;
  strain: number;
}

const MARKUP = `
<div class="sim-frame" data-sim-cloth>
  <div class="sim-header">
    <span class="bench-cell-label">Verlet Silk Cloth · 20 × 11 Tearable Mesh</span>
    <span class="sim-readout" data-cloth-readout>0 / 0 links</span>
  </div>
  <div class="sim-canvas-wrap sim-canvas-wrap--cloth">
    <canvas class="sim-canvas" data-cloth-canvas></canvas>
  </div>
  <div class="sim-controls">
    <div class="sim-pill-group" role="group" aria-label="Interaction mode">
      <button type="button" class="sim-pill sim-pill--amber" data-cloth-mode="cut" aria-pressed="true">Drag to Cut</button>
      <button type="button" class="sim-pill" data-cloth-mode="pull" aria-pressed="false">Pull Mesh</button>
    </div>
    <div class="sim-actions">
      <button type="button" class="sim-action-btn" data-cloth-wind aria-pressed="true">Wind: On</button>
      <button type="button" class="sim-action-btn" data-cloth-reset>Reset Cloth</button>
    </div>
  </div>
</div>
`;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

export function createVerletCloth(container: HTMLElement): LabSpecimenHandle {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let nodes: NodePt[] = [];
  let links: Link[] = [];
  let meshW = 720;
  let meshH = 380;

  let mounted = false;
  let rafId = 0;
  let lastNow = 0;
  let windPhase = 0; // Integrated phase (0..1)
  let windEnabled = true;
  let mode: 'cut' | 'pull' = 'cut';
  let frameCount = 0;

  // Pointer aerodynamic ripple & cutting state
  let pointerActive = false;
  let pointerDown = false;
  let px = 0;
  let py = 0;
  let prevPx = 0;
  let prevPy = 0;
  let sliceFlash: { x0: number; y0: number; x1: number; y1: number; alpha: number } | null = null;
  let grabbedIdx = -1;

  let canvas: HTMLCanvasElement | null = null;
  let readoutEl: HTMLElement | null = null;
  let cleanupFns: Array<() => void> = [];

  const buildMesh = (w: number, h: number) => {
    meshW = Math.max(240, w);
    meshH = Math.max(180, h);
    const spanX = Math.min(meshW * 0.78, 660);
    const spanY = Math.min(meshH * 0.7, 290);
    const startX = (meshW - spanX) * 0.5;
    const startY = Math.max(30, meshH * 0.11);
    const dx = spanX / (COLS - 1);
    const dy = spanY / (ROWS - 1);

    nodes = [];
    links = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const x = startX + c * dx;
        const y = startY + r * dy;
        nodes.push({
          x,
          y,
          ox: x,
          oy: y,
          pinned: r === 0,
        });
      }
    }

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const i = r * COLS + c;
        if (c < COLS - 1) {
          links.push({ a: i, b: i + 1, rest: dx, active: true, strain: 0 });
        }
        if (r < ROWS - 1) {
          links.push({ a: i, b: i + COLS, rest: dy, active: true, strain: 0 });
        }
      }
    }
  };

  const stepPhysics = (dt: number) => {
    frameCount += 1;
    windPhase = (windPhase + dt * 0.45) % 1.0;
    const windBase = windEnabled ? Math.sin(windPhase * Math.PI * 2) * 140 + 60 : 0;
    const pvx = pointerActive ? clamp((px - prevPx) / Math.max(dt, 0.008), -900, 900) : 0;
    const pvy = pointerActive ? clamp((py - prevPy) / Math.max(dt, 0.008), -900, 900) : 0;

    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      if (n.pinned) continue;
      if (i === grabbedIdx && pointerDown && mode === 'pull') {
        n.x = px;
        n.y = py;
        n.ox = px;
        n.oy = py;
        continue;
      }

      const vx = (n.x - n.ox) * DAMPING;
      const vy = (n.y - n.oy) * DAMPING;
      n.ox = n.x;
      n.oy = n.y;

      let fx = windBase * (0.45 + 0.55 * Math.sin(n.y * 0.02 + windPhase * Math.PI * 2));
      let fy = GRAVITY;

      // Aerodynamic pointer ripple when sweeping near the cloth
      if (pointerActive && !(pointerDown && mode === 'cut')) {
        const dx = n.x - px;
        const dy = n.y - py;
        const d2 = dx * dx + dy * dy;
        const radius = 84;
        if (d2 < radius * radius) {
          const falloff = 1 - Math.sqrt(d2) / radius;
          fx += pvx * falloff * 0.9;
          fy += pvy * falloff * 0.9;
        }
      }

      n.x += vx + fx * dt * dt;
      n.y += vy + fy * dt * dt;

      // Soft bottom containment
      if (n.y > meshH - 12) {
        n.y = meshH - 12;
      }
      if (n.x < 12) n.x = 12;
      if (n.x > meshW - 12) n.x = meshW - 12;
    }

    // 5-pass Jakobsen constraint relaxation with tear-strain tracking
    for (let iter = 0; iter < RELAX_ITERS; iter += 1) {
      for (let i = 0; i < links.length; i += 1) {
        const l = links[i];
        if (!l.active) continue;
        const na = nodes[l.a];
        const nb = nodes[l.b];
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const ratio = dist / l.rest;

        if (ratio > TEAR_FACTOR && iter === 0) {
          l.active = false;
          l.strain = 0;
          continue;
        }

        l.strain = clamp((ratio - 1.0) / (TEAR_FACTOR - 1.0), 0, 1);
        const diff = (dist - l.rest) / dist;
        if (!na.pinned && !nb.pinned) {
          na.x += dx * 0.5 * diff;
          na.y += dy * 0.5 * diff;
          nb.x -= dx * 0.5 * diff;
          nb.y -= dy * 0.5 * diff;
        } else if (!na.pinned) {
          na.x += dx * diff;
          na.y += dy * diff;
        } else if (!nb.pinned) {
          nb.x -= dx * diff;
          nb.y -= dy * diff;
        }
      }
    }

    if (sliceFlash) {
      sliceFlash.alpha -= dt * 3.8;
      if (sliceFlash.alpha <= 0) sliceFlash = null;
    }
    prevPx = px;
    prevPy = py;
  };

  const renderCloth = () => {
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / meshW;
    const sy = h / meshH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

    // Subtle Tektronix graticule
    ctx.strokeStyle = '#141B24';
    ctx.lineWidth = Math.max(1, dpr * 0.75);
    ctx.beginPath();
    for (let i = 1; i < 10; i += 1) {
      const gx = Math.round((w * i) / 10) + 0.5;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let j = 1; j < 5; j += 1) {
      const gy = Math.round((h * j) / 5) + 0.5;
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    // Subtle matte silk quad fill where all 4 surrounding links remain intact
    ctx.fillStyle = 'rgba(34, 42, 54, 0.34)';
    ctx.beginPath();
    for (let r = 0; r < ROWS - 1; r += 1) {
      for (let c = 0; c < COLS - 1; c += 1) {
        const i0 = r * COLS + c;
        const i1 = i0 + 1;
        const i2 = i0 + COLS + 1;
        const i3 = i0 + COLS;
        const a = nodes[i0];
        const b = nodes[i1];
        const d = nodes[i2];
        const e = nodes[i3];
        if (Math.hypot(b.x - a.x, b.y - a.y) < 110 && Math.hypot(e.x - a.x, e.y - a.y) < 110) {
          ctx.moveTo(a.x * sx, a.y * sy);
          ctx.lineTo(b.x * sx, b.y * sy);
          ctx.lineTo(d.x * sx, d.y * sy);
          ctx.lineTo(e.x * sx, e.y * sy);
          ctx.closePath();
        }
      }
    }
    ctx.fill();

    // Warp / weft links colored by live tension strain (matte slate -> #E86A17 amber)
    let intact = 0;
    let peakStrain = 0;
    ctx.lineCap = 'round';

    for (let i = 0; i < links.length; i += 1) {
      const l = links[i];
      if (!l.active) continue;
      intact += 1;
      if (l.strain > peakStrain) peakStrain = l.strain;

      const na = nodes[l.a];
      const nb = nodes[l.b];
      const t = clamp(l.strain * 1.45, 0, 1);
      const r = Math.round(92 + (232 - 92) * t);
      const g = Math.round(106 + (106 - 106) * t + (t > 0.72 ? (t - 0.72) * 140 : 0));
      const b = Math.round(126 + (23 - 126) * t);
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = (1.15 + t * 0.9) * dpr;
      ctx.beginPath();
      ctx.moveTo(na.x * sx, na.y * sy);
      ctx.lineTo(nb.x * sx, nb.y * sy);
      ctx.stroke();
    }

    // Top anchor pins
    for (let c = 0; c < COLS; c += 1) {
      const n = nodes[c];
      if (!n?.pinned) continue;
      ctx.fillStyle = c === 0 || c === COLS - 1 ? '#E86A17' : '#A2AAB6';
      ctx.beginPath();
      ctx.arc(n.x * sx, n.y * sy, 2.8 * dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brief amber cut trail feedback
    if (sliceFlash) {
      ctx.save();
      ctx.strokeStyle = `rgba(232, 106, 23, ${clamp(sliceFlash.alpha, 0, 1)})`;
      ctx.lineWidth = 2.2 * dpr;
      ctx.beginPath();
      ctx.moveTo(sliceFlash.x0 * sx, sliceFlash.y0 * sy);
      ctx.lineTo(sliceFlash.x1 * sx, sliceFlash.y1 * sy);
      ctx.stroke();
      ctx.restore();
    }

    if (readoutEl && (frameCount % 5 === 0 || reducedMotionQuery.matches)) {
      readoutEl.textContent = `${intact} / ${links.length} links · Peak ${Math.round(peakStrain * 100)}%`;
    }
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
    if (nodes.length === 0) {
      buildMesh(rect.width, rect.height);
    }
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!mounted || document.hidden || reducedMotionQuery.matches) {
      lastNow = 0;
      return;
    }
    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.004, 0.025) : 0.016;
    lastNow = now;
    stepPhysics(dt);
    renderCloth();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!mounted || document.hidden) return;
    syncCanvasSize();
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderCloth();
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const toMeshCoords = (clientX: number, clientY: number): [number, number] | null => {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return [
      ((clientX - rect.left) / rect.width) * meshW,
      ((clientY - rect.top) / rect.height) * meshH,
    ];
  };

  const cutAlong = (x0: number, y0: number, x1: number, y1: number) => {
    for (let i = 0; i < links.length; i += 1) {
      const l = links[i];
      if (!l.active) continue;
      const na = nodes[l.a];
      const nb = nodes[l.b];
      if (segmentsIntersect(x0, y0, x1, y1, na.x, na.y, nb.x, nb.y)) {
        l.active = false;
        l.strain = 0;
      }
    }
    sliceFlash = { x0, y0, x1, y1, alpha: 0.9 };
  };

  return {
    mount() {
      if (mounted) return;
      mounted = true;
      container.innerHTML = MARKUP;
      cleanupFns = [];

      canvas = container.querySelector<HTMLCanvasElement>('[data-cloth-canvas]');
      readoutEl = container.querySelector<HTMLElement>('[data-cloth-readout]');
      const modeBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-cloth-mode]'));
      const windBtn = container.querySelector<HTMLButtonElement>('[data-cloth-wind]');
      const resetBtn = container.querySelector<HTMLButtonElement>('[data-cloth-reset]');

      syncCanvasSize();
      if (nodes.length === 0) {
        buildMesh(720, 380);
      }
      // Warm settle on first mount so cloth drapes naturally
      for (let w = 0; w < 24; w += 1) {
        stepPhysics(0.016);
      }

      for (const btn of modeBtns) {
        const onClick = () => {
          mode = btn.dataset.clothMode === 'pull' ? 'pull' : 'cut';
          for (const b of modeBtns) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          }
          if (canvas) {
            canvas.style.cursor = mode === 'cut' ? 'crosshair' : 'grab';
          }
        };
        btn.addEventListener('click', onClick);
        cleanupFns.push(() => btn.removeEventListener('click', onClick));
      }

      if (windBtn) {
        const onWind = () => {
          windEnabled = !windEnabled;
          windBtn.setAttribute('aria-pressed', windEnabled ? 'true' : 'false');
          windBtn.textContent = windEnabled ? 'Wind: On' : 'Wind: Off';
        };
        windBtn.addEventListener('click', onWind);
        cleanupFns.push(() => windBtn.removeEventListener('click', onWind));
      }

      if (resetBtn) {
        const onReset = () => {
          buildMesh(meshW, meshH);
          for (let w = 0; w < 18; w += 1) stepPhysics(0.016);
          renderCloth();
        };
        resetBtn.addEventListener('click', onReset);
        cleanupFns.push(() => resetBtn.removeEventListener('click', onReset));
      }

      if (canvas) {
        const cv = canvas;
        let activePointer = -1;
        cv.style.cursor = mode === 'cut' ? 'crosshair' : 'grab';

        const onDown = (e: PointerEvent) => {
          const pt = toMeshCoords(e.clientX, e.clientY);
          if (!pt) return;
          activePointer = e.pointerId;
          cv.setPointerCapture(activePointer);
          pointerActive = true;
          pointerDown = true;
          px = pt[0];
          py = pt[1];
          prevPx = px;
          prevPy = py;

          if (mode === 'pull') {
            let bestDist = 42;
            let best = -1;
            for (let i = 0; i < nodes.length; i += 1) {
              if (nodes[i].pinned) continue;
              const d = Math.hypot(nodes[i].x - px, nodes[i].y - py);
              if (d < bestDist) {
                bestDist = d;
                best = i;
              }
            }
            grabbedIdx = best;
            cv.style.cursor = 'grabbing';
          }
        };

        const onMove = (e: PointerEvent) => {
          const pt = toMeshCoords(e.clientX, e.clientY);
          if (!pt) return;
          pointerActive = true;
          const oldX = px;
          const oldY = py;
          px = pt[0];
          py = pt[1];
          if (pointerDown && e.pointerId === activePointer && mode === 'cut') {
            cutAlong(oldX, oldY, px, py);
            if (reducedMotionQuery.matches) renderCloth();
          }
        };

        const onUp = (e: PointerEvent) => {
          if (e.pointerId === activePointer) {
            pointerDown = false;
            grabbedIdx = -1;
            cv.style.cursor = mode === 'cut' ? 'crosshair' : 'grab';
            if (cv.hasPointerCapture(activePointer)) cv.releasePointerCapture(activePointer);
          }
        };

        const onLeave = () => {
          if (!pointerDown) pointerActive = false;
        };

        cv.addEventListener('pointerdown', onDown);
        cv.addEventListener('pointermove', onMove);
        cv.addEventListener('pointerup', onUp);
        cv.addEventListener('pointercancel', onUp);
        cv.addEventListener('pointerleave', onLeave);
        cleanupFns.push(() => {
          cv.removeEventListener('pointerdown', onDown);
          cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp);
          cv.removeEventListener('pointercancel', onUp);
          cv.removeEventListener('pointerleave', onLeave);
        });
      }

      const onReduced = () => {
        if (mounted) startLoop();
      };
      reducedMotionQuery.addEventListener('change', onReduced);
      cleanupFns.push(() => reducedMotionQuery.removeEventListener('change', onReduced));

      startLoop();
    },
    resize() {
      if (!mounted) return;
      syncCanvasSize();
      if (reducedMotionQuery.matches) renderCloth();
    },
    unmount() {
      mounted = false;
      stopLoop();
      pointerActive = false;
      pointerDown = false;
      grabbedIdx = -1;
      for (const fn of cleanupFns) fn();
      cleanupFns = [];
      container.replaceChildren();
    },
  };
}
