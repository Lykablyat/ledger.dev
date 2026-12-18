import type { LabSpecimenHandle } from '../types';

const GRID_W = 128;
const GRID_H = 72;

const EMPTY = 0;
const SAND = 1;
const STONE = 2;
const WATER = 3;
const LAVA = 4;
const SPARK = 5;
const STEAM = 6;

type BrushElement = typeof SAND | typeof STONE | typeof WATER | typeof LAVA | typeof EMPTY;

const MARKUP = `
<div class="sim-frame" data-sim-sand>
  <div class="sim-header">
    <span class="bench-cell-label">Cellular Automata · 128 × 72 Grid</span>
    <span class="sim-readout" data-sand-readout>0 active cells</span>
  </div>
  <div class="sim-canvas-wrap sim-canvas-wrap--sand">
    <canvas class="sim-canvas sim-canvas--pixelated" data-sand-canvas></canvas>
  </div>
  <div class="sim-controls">
    <div class="sim-pill-group" role="group" aria-label="Element selector">
      <button type="button" class="sim-pill" data-sand-elem="1" aria-pressed="true">Sand</button>
      <button type="button" class="sim-pill" data-sand-elem="2" aria-pressed="false">Stone</button>
      <button type="button" class="sim-pill" data-sand-elem="3" aria-pressed="false">Water</button>
      <button type="button" class="sim-pill sim-pill--amber" data-sand-elem="4" aria-pressed="false">Lava</button>
      <button type="button" class="sim-pill" data-sand-elem="0" aria-pressed="false">Erase</button>
    </div>

    <div class="sim-pill-group" role="group" aria-label="Brush size">
      <button type="button" class="sim-pill" data-sand-brush="1" aria-pressed="false">S</button>
      <button type="button" class="sim-pill" data-sand-brush="3" aria-pressed="true">M</button>
      <button type="button" class="sim-pill" data-sand-brush="5" aria-pressed="false">L</button>
    </div>

    <div class="sim-actions">
      <button type="button" class="sim-action-btn" data-sand-seed>Seed Basin</button>
      <button type="button" class="sim-action-btn" data-sand-clear>Clear</button>
    </div>
  </div>
</div>
`;

export function createFallingSand(container: HTMLElement): LabSpecimenHandle {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const size = GRID_W * GRID_H;
  const cells = new Uint8Array(size);
  const variant = new Uint8Array(size);
  const life = new Uint8Array(size);

  // Offscreen pixel buffer for crisp nearest-neighbor rendering
  const offCanvas = document.createElement('canvas');
  offCanvas.width = GRID_W;
  offCanvas.height = GRID_H;
  const offCtx = offCanvas.getContext('2d')!;
  const imgData = offCtx.createImageData(GRID_W, GRID_H);
  const pixels = imgData.data;

  // Offscreen bloom buffer for emissive amber Lava & Sparks
  const bloomCanvas = document.createElement('canvas');
  bloomCanvas.width = GRID_W;
  bloomCanvas.height = GRID_H;
  const bloomCtx = bloomCanvas.getContext('2d')!;
  const bloomData = bloomCtx.createImageData(GRID_W, GRID_H);
  const bloomPixels = bloomData.data;

  let mounted = false;
  let rafId = 0;
  let tickCount = 0;
  let selectedElem: BrushElement = SAND;
  let brushRadius = 3;
  let cleanupFns: Array<() => void> = [];

  let canvas: HTMLCanvasElement | null = null;
  let readoutEl: HTMLElement | null = null;

  const idx = (x: number, y: number) => y * GRID_W + x;

  const setCell = (x: number, y: number, type: number, ttl = 0) => {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return;
    const i = idx(x, y);
    cells[i] = type;
    variant[i] = Math.floor(Math.random() * 255);
    life[i] = ttl;
  };

  const swapCells = (a: number, b: number) => {
    const tc = cells[a];
    cells[a] = cells[b];
    cells[b] = tc;
    const tv = variant[a];
    variant[a] = variant[b];
    variant[b] = tv;
    const tl = life[a];
    life[a] = life[b];
    life[b] = tl;
  };

  const seedBasin = () => {
    cells.fill(EMPTY);
    life.fill(0);
    // Matte architectural stone basin
    for (let x = 22; x <= 106; x += 1) {
      setCell(x, 61, STONE);
      setCell(x, 62, STONE);
    }
    for (let y = 44; y <= 62; y += 1) {
      setCell(22, y, STONE);
      setCell(23, y, STONE);
      setCell(105, y, STONE);
      setCell(106, y, STONE);
    }
    // Diagonal baffle shelves for sand & lava cascades
    for (let i = 0; i < 20; i += 1) {
      setCell(30 + i, 24 + Math.floor(i * 0.35), STONE);
      setCell(98 - i, 22 + Math.floor(i * 0.38), STONE);
    }
    // Pool of steel-slate water on right half of basin
    for (let y = 52; y <= 60; y += 1) {
      for (let x = 58; x <= 104; x += 1) {
        setCell(x, y, WATER);
      }
    }
    // Initial mound of matte slate sand on left
    for (let y = 8; y < 20; y += 1) {
      for (let x = 32; x < 48; x += 1) {
        if (Math.random() < 0.72) setCell(x, y, SAND);
      }
    }
    // Small molten #E86A17 amber lava drop above right baffle
    for (let y = 10; y < 17; y += 1) {
      for (let x = 84; x < 95; x += 1) {
        if (Math.random() < 0.75) setCell(x, y, LAVA);
      }
    }
  };

  const paintCircle = (cx: number, cy: number) => {
    const r = brushRadius;
    const r2 = r * r;
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (dx * dx + dy * dy > r2) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) continue;
        if (selectedElem === EMPTY) {
          setCell(x, y, EMPTY);
        } else if (selectedElem === STONE) {
          setCell(x, y, STONE);
        } else if (Math.random() < 0.72 || r <= 1) {
          const i = idx(x, y);
          if (cells[i] === EMPTY || selectedElem === LAVA) {
            setCell(x, y, selectedElem);
          }
        }
      }
    }
  };

  const paintLine = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      paintCircle(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t));
    }
  };

  const stepSimulation = () => {
    tickCount += 1;
    const leftToRight = (tickCount & 1) === 0;
    const moved = new Uint8Array(size);

    for (let y = GRID_H - 1; y >= 0; y -= 1) {
      for (let xi = 0; xi < GRID_W; xi += 1) {
        const x = leftToRight ? xi : GRID_W - 1 - xi;
        const i = idx(x, y);
        if (moved[i]) continue;
        const t = cells[i];
        if (t === EMPTY || t === STONE) continue;

        if (t === SAND) {
          if (y + 1 < GRID_H) {
            const below = idx(x, y + 1);
            if (cells[below] === EMPTY || cells[below] === WATER || cells[below] === STEAM) {
              swapCells(i, below);
              moved[below] = 1;
              continue;
            }
            const dir = Math.random() < 0.5 ? -1 : 1;
            const d1x = x + dir;
            const d2x = x - dir;
            if (d1x >= 0 && d1x < GRID_W) {
              const d1 = idx(d1x, y + 1);
              if (cells[d1] === EMPTY || cells[d1] === WATER) {
                swapCells(i, d1);
                moved[d1] = 1;
                continue;
              }
            }
            if (d2x >= 0 && d2x < GRID_W) {
              const d2 = idx(d2x, y + 1);
              if (cells[d2] === EMPTY || cells[d2] === WATER) {
                swapCells(i, d2);
                moved[d2] = 1;
                continue;
              }
            }
          }
        } else if (t === WATER) {
          if (y + 1 < GRID_H) {
            const below = idx(x, y + 1);
            if (cells[below] === EMPTY || cells[below] === STEAM) {
              swapCells(i, below);
              moved[below] = 1;
              continue;
            }
          }
          const dir = Math.random() < 0.5 ? -1 : 1;
          if (y + 1 < GRID_H) {
            const d1x = x + dir;
            const d2x = x - dir;
            if (d1x >= 0 && d1x < GRID_W && cells[idx(d1x, y + 1)] === EMPTY) {
              const target = idx(d1x, y + 1);
              swapCells(i, target);
              moved[target] = 1;
              continue;
            }
            if (d2x >= 0 && d2x < GRID_W && cells[idx(d2x, y + 1)] === EMPTY) {
              const target = idx(d2x, y + 1);
              swapCells(i, target);
              moved[target] = 1;
              continue;
            }
          }
          for (let step = 1; step <= 2; step += 1) {
            const sx = x + dir * step;
            if (sx < 0 || sx >= GRID_W) break;
            const si = idx(sx, y);
            if (cells[si] === EMPTY) {
              swapCells(i, si);
              moved[si] = 1;
              break;
            }
            if (cells[si] !== WATER) break;
          }
        } else if (t === LAVA) {
          // React with adjacent water -> Stone + Steam + Spark
          let reacted = false;
          const dirs = [
            [0, 1],
            [0, -1],
            [-1, 0],
            [1, 0],
          ];
          for (const [dx, dy] of dirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
            const ni = idx(nx, ny);
            if (cells[ni] === WATER) {
              setCell(x, y, STONE);
              setCell(nx, ny, Math.random() < 0.25 ? SPARK : STEAM, 36 + Math.floor(Math.random() * 28));
              moved[i] = 1;
              moved[ni] = 1;
              reacted = true;
              break;
            }
          }
          if (reacted) continue;

          // Occasional rising amber spark above open lava
          if (y > 0 && cells[idx(x, y - 1)] === EMPTY && Math.random() < 0.004) {
            setCell(x, y - 1, SPARK, 18 + Math.floor(Math.random() * 20));
          }

          if ((tickCount & 1) === 0) continue; // Viscous slow flow

          if (y + 1 < GRID_H && cells[idx(x, y + 1)] === EMPTY) {
            const b = idx(x, y + 1);
            swapCells(i, b);
            moved[b] = 1;
            continue;
          }
          const dir = Math.random() < 0.5 ? -1 : 1;
          if (y + 1 < GRID_H && x + dir >= 0 && x + dir < GRID_W && cells[idx(x + dir, y + 1)] === EMPTY) {
            const d = idx(x + dir, y + 1);
            swapCells(i, d);
            moved[d] = 1;
            continue;
          }
          if (x + dir >= 0 && x + dir < GRID_W && cells[idx(x + dir, y)] === EMPTY) {
            const s = idx(x + dir, y);
            swapCells(i, s);
            moved[s] = 1;
          }
        } else if (t === SPARK || t === STEAM) {
          if (life[i] <= 1) {
            setCell(x, y, EMPTY);
            continue;
          }
          life[i] -= 1;
          const drift = Math.floor(Math.random() * 3) - 1;
          const nx = Math.max(0, Math.min(GRID_W - 1, x + drift));
          const ny = y - 1;
          if (ny >= 0 && cells[idx(nx, ny)] === EMPTY) {
            const target = idx(nx, ny);
            swapCells(i, target);
            moved[target] = 1;
          }
        }
      }
    }
  };

  const renderGrid = () => {
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let activeCount = 0;

    for (let i = 0; i < size; i += 1) {
      const t = cells[i];
      const v = variant[i];
      const p = i * 4;
      if (t !== EMPTY) activeCount += 1;

      // Clear bloom pixel by default
      bloomPixels[p] = 0;
      bloomPixels[p + 1] = 0;
      bloomPixels[p + 2] = 0;
      bloomPixels[p + 3] = 0;

      if (t === EMPTY) {
        pixels[p] = 11;
        pixels[p + 1] = 14;
        pixels[p + 2] = 18;
        pixels[p + 3] = 255;
      } else if (t === SAND) {
        const d = (v % 26) - 12;
        pixels[p] = 142 + d;
        pixels[p + 1] = 138 + d;
        pixels[p + 2] = 128 + d;
        pixels[p + 3] = 255;
      } else if (t === STONE) {
        const d = (v % 18) - 8;
        pixels[p] = 66 + d;
        pixels[p + 1] = 74 + d;
        pixels[p + 2] = 86 + d;
        pixels[p + 3] = 255;
      } else if (t === WATER) {
        const shimmer = (v % 16) - 6 + ((tickCount + i) % 19 === 0 ? 12 : 0);
        pixels[p] = 58 + Math.round(shimmer * 0.4);
        pixels[p + 1] = 96 + Math.round(shimmer * 0.6);
        pixels[p + 2] = 128 + Math.round(shimmer * 0.8);
        pixels[p + 3] = 255;
      } else if (t === LAVA) {
        const pulse = Math.sin(tickCount * 0.1 + v * 0.25) * 0.5 + 0.5;
        pixels[p] = Math.round(218 + pulse * 32);
        pixels[p + 1] = Math.round(92 + pulse * 48);
        pixels[p + 2] = Math.round(18 + pulse * 16);
        pixels[p + 3] = 255;

        bloomPixels[p] = 232;
        bloomPixels[p + 1] = 106;
        bloomPixels[p + 2] = 23;
        bloomPixels[p + 3] = Math.round(115 + pulse * 70);
      } else if (t === SPARK) {
        const a = Math.min(1, life[i] / 26);
        pixels[p] = 255;
        pixels[p + 1] = Math.round(150 + a * 75);
        pixels[p + 2] = Math.round(52 + a * 40);
        pixels[p + 3] = 255;

        bloomPixels[p] = 232;
        bloomPixels[p + 1] = 106;
        bloomPixels[p + 2] = 23;
        bloomPixels[p + 3] = Math.round(a * 190);
      } else if (t === STEAM) {
        const a = Math.min(1, life[i] / 40);
        pixels[p] = Math.round(110 + a * 42);
        pixels[p + 1] = Math.round(124 + a * 40);
        pixels[p + 2] = Math.round(142 + a * 38);
        pixels[p + 3] = 255;
      }
    }

    offCtx.putImageData(imgData, 0, 0);
    bloomCtx.putImageData(bloomData, 0, 0);

    const w = canvas.width;
    const h = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(offCanvas, 0, 0, w, h);

    // Subtle emissive amber bloom strictly for Lava & Spark cells
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.filter = 'blur(8px)';
    ctx.globalAlpha = 0.65;
    ctx.drawImage(bloomCanvas, 0, 0, w, h);
    ctx.restore();

    if (readoutEl && (tickCount % 6 === 0 || reducedMotionQuery.matches)) {
      readoutEl.textContent = `${activeCount.toLocaleString()} active cells`;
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
    stepSimulation();
    renderGrid();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!mounted || document.hidden) return;
    syncCanvasSize();
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderGrid();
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

      canvas = container.querySelector<HTMLCanvasElement>('[data-sand-canvas]');
      readoutEl = container.querySelector<HTMLElement>('[data-sand-readout]');
      const elemBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-sand-elem]'));
      const brushBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-sand-brush]'));
      const seedBtn = container.querySelector<HTMLButtonElement>('[data-sand-seed]');
      const clearBtn = container.querySelector<HTMLButtonElement>('[data-sand-clear]');

      // Seed only when empty so switching back preserves user creations
      let hasCells = false;
      for (let i = 0; i < size; i += 1) {
        if (cells[i] !== EMPTY) {
          hasCells = true;
          break;
        }
      }
      if (!hasCells) seedBasin();

      for (const btn of elemBtns) {
        const onClick = () => {
          selectedElem = Number(btn.dataset.sandElem) as BrushElement;
          for (const b of elemBtns) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          }
        };
        btn.addEventListener('click', onClick);
        cleanupFns.push(() => btn.removeEventListener('click', onClick));
      }

      for (const btn of brushBtns) {
        const onClick = () => {
          brushRadius = Number(btn.dataset.sandBrush) || 3;
          for (const b of brushBtns) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          }
        };
        btn.addEventListener('click', onClick);
        cleanupFns.push(() => btn.removeEventListener('click', onClick));
      }

      if (seedBtn) {
        const onSeed = () => {
          seedBasin();
          renderGrid();
        };
        seedBtn.addEventListener('click', onSeed);
        cleanupFns.push(() => seedBtn.removeEventListener('click', onSeed));
      }

      if (clearBtn) {
        const onClear = () => {
          cells.fill(EMPTY);
          life.fill(0);
          renderGrid();
        };
        clearBtn.addEventListener('click', onClear);
        cleanupFns.push(() => clearBtn.removeEventListener('click', onClear));
      }

      if (canvas) {
        const cv = canvas;
        let drawing = false;
        let pointerId = -1;
        let lastPt: [number, number] | null = null;

        const onDown = (e: PointerEvent) => {
          drawing = true;
          pointerId = e.pointerId;
          cv.setPointerCapture(pointerId);
          const pt = toGridCoords(e.clientX, e.clientY);
          if (pt) {
            paintCircle(pt[0], pt[1]);
            lastPt = pt;
            if (reducedMotionQuery.matches) renderGrid();
          }
        };
        const onMove = (e: PointerEvent) => {
          if (!drawing || e.pointerId !== pointerId) return;
          const pt = toGridCoords(e.clientX, e.clientY);
          if (!pt) return;
          if (lastPt) paintLine(lastPt[0], lastPt[1], pt[0], pt[1]);
          else paintCircle(pt[0], pt[1]);
          lastPt = pt;
          if (reducedMotionQuery.matches) renderGrid();
        };
        const onUp = (e: PointerEvent) => {
          if (!drawing || e.pointerId !== pointerId) return;
          drawing = false;
          lastPt = null;
          if (cv.hasPointerCapture(pointerId)) cv.releasePointerCapture(pointerId);
        };

        cv.addEventListener('pointerdown', onDown);
        cv.addEventListener('pointermove', onMove);
        cv.addEventListener('pointerup', onUp);
        cv.addEventListener('pointercancel', onUp);
        cleanupFns.push(() => {
          cv.removeEventListener('pointerdown', onDown);
          cv.removeEventListener('pointermove', onMove);
          cv.removeEventListener('pointerup', onUp);
          cv.removeEventListener('pointercancel', onUp);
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
      if (reducedMotionQuery.matches) renderGrid();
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
