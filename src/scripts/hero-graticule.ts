import { isWorkshopOpen, onWorkshopStateChange } from './workshop-wipe';

interface DashCell {
  x: number;
  y: number;
  angle: number;
  lift: number;
  rim: number;
}

const CELL_SPACING = 36;
const DASH_LENGTH = 8;
const STROKE_WIDTH = 1.25;
const INFLUENCE_RADIUS = 220;
const RING_CENTER = 0.82;
const RING_WIDTH = 0.16;
const SETTLE_EPS = 0.001;

// Resting matte slate RGB + alpha
const BASE_R = 196;
const BASE_G = 204;
const BASE_B = 214;
const BASE_ALPHA = 0.11;

// Amber glint #E86A17
const AMBER_R = 232;
const AMBER_G = 106;
const AMBER_B = 23;

function shortestSymmetricAngleDiff(target: number, current: number): number {
  let diff = (target - current) % Math.PI;
  if (diff > Math.PI * 0.5) diff -= Math.PI;
  if (diff < -Math.PI * 0.5) diff += Math.PI;
  return diff;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const GRATICULE_STORAGE_KEY = 'ledger:graticule';
let toggleGraticuleFn: (() => boolean) | null = null;
let isGraticuleEnabledFn: (() => boolean) | null = null;

export function toggleGraticule(): boolean {
  return toggleGraticuleFn?.() ?? true;
}

export function isGraticuleEnabled(): boolean {
  return isGraticuleEnabledFn?.() ?? true;
}

export function initHeroGraticule(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-portfolio-bg]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const plate = document.querySelector<HTMLElement>('[data-hero-plate]');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cells: DashCell[] = [];

  let rafId = 0;
  let lastTime = 0;
  let enabled = true;
  try {
    enabled = window.localStorage.getItem(GRATICULE_STORAGE_KEY) !== 'off';
  } catch {
    enabled = true;
  }

  let pointerInside = false;
  let overPlate = false;
  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let strength = 0;
  let targetStrength = 0;

  const isDrawerOpen = () => Boolean(document.querySelector('dialog[open]'));

  const buildGrid = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cols = Math.ceil(width / CELL_SPACING) + 1;
    const rows = Math.ceil(height / CELL_SPACING) + 1;
    const offsetX = (width - (cols - 1) * CELL_SPACING) * 0.5;
    const offsetY = (height - (rows - 1) * CELL_SPACING) * 0.5;

    cells = [];
    for (let r = 0; r < rows; r++) {
      const y = offsetY + r * CELL_SPACING;
      for (let c = 0; c < cols; c++) {
        const x = offsetX + c * CELL_SPACING;
        cells.push({ x, y, angle: 0, lift: 0, rim: 0 });
      }
    }
  };

  const drawFrame = () => {
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = STROKE_WIDTH;
    ctx.lineCap = 'round';

    const half = DASH_LENGTH * 0.5;

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const cos = Math.cos(cell.angle);
      const sin = Math.sin(cell.angle);

      const x1 = cell.x - cos * half;
      const y1 = cell.y - sin * half;
      const x2 = cell.x + cos * half;
      const y2 = cell.y + sin * half;

      const r = Math.round(BASE_R + (AMBER_R - BASE_R) * cell.rim);
      const g = Math.round(BASE_G + (AMBER_G - BASE_G) * cell.rim);
      const b = Math.round(BASE_B + (AMBER_B - BASE_B) * cell.rim);
      const a = BASE_ALPHA + cell.lift * 0.16 + cell.rim * 0.52;

      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const tick = (now: number) => {
    if (isWorkshopOpen() || isDrawerOpen()) {
      stopLoop();
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001)) : 1 / 60;
    lastTime = now;

    const posLerp = 1 - Math.exp(-dt * 12);
    const strLerp = 1 - Math.exp(-dt * 7);
    const angLerp = 1 - Math.exp(-dt * 11);
    const valLerp = 1 - Math.exp(-dt * 9);

    curX += (targetX - curX) * posLerp;
    curY += (targetY - curY) * posLerp;
    strength += (targetStrength - strength) * strLerp;

    if (Math.abs(targetStrength - strength) < SETTLE_EPS * 0.5) {
      strength = targetStrength;
    }

    let maxDelta = Math.abs(targetStrength - strength);
    const posDelta = Math.hypot(targetX - curX, targetY - curY);
    if (targetStrength > 0 && posDelta > 0.25) {
      maxDelta = Math.max(maxDelta, posDelta / INFLUENCE_RADIUS);
    }

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      let targetAngle = 0;
      let targetLift = 0;
      let targetRim = 0;

      if (strength > SETTLE_EPS) {
        const dx = curX - cell.x;
        const dy = curY - cell.y;
        const dist = Math.hypot(dx, dy);

        if (dist < INFLUENCE_RADIUS) {
          const normDist = dist / INFLUENCE_RADIUS;
          const falloff = smoothstep(1 - normDist) * strength;

          if (dist > 0.001) {
            const toPointer = Math.atan2(dy, dx);
            targetAngle = shortestSymmetricAngleDiff(toPointer, 0) * falloff;
          }

          targetLift = falloff;

          const ringDelta = (normDist - RING_CENTER) / RING_WIDTH;
          const ringBell = Math.exp(-(ringDelta * ringDelta));
          targetRim = ringBell * strength;
        }
      }

      const dAngle = shortestSymmetricAngleDiff(targetAngle, cell.angle);
      cell.angle += dAngle * angLerp;
      cell.lift += (targetLift - cell.lift) * valLerp;
      cell.rim += (targetRim - cell.rim) * valLerp;

      if (Math.abs(dAngle) < SETTLE_EPS * 0.5 && Math.abs(targetAngle) < SETTLE_EPS) {
        cell.angle = 0;
      }
      if (Math.abs(targetLift - cell.lift) < SETTLE_EPS * 0.5 && targetLift === 0) {
        cell.lift = 0;
      }
      if (Math.abs(targetRim - cell.rim) < SETTLE_EPS * 0.5 && targetRim === 0) {
        cell.rim = 0;
      }

      const cellDelta = Math.max(
        Math.abs(dAngle),
        Math.abs(targetLift - cell.lift),
        Math.abs(targetRim - cell.rim)
      );
      if (cellDelta > maxDelta) maxDelta = cellDelta;
    }

    drawFrame();

    if (maxDelta >= SETTLE_EPS || (pointerInside && !overPlate)) {
      rafId = requestAnimationFrame(tick);
    } else {
      // Snap cleanly to resting state if decaying to zero
      if (targetStrength === 0 && strength === 0) {
        for (let i = 0; i < cells.length; i++) {
          cells[i].angle = 0;
          cells[i].lift = 0;
          cells[i].rim = 0;
        }
        drawFrame();
      }
      stopLoop();
    }
  };

  const ensureLoop = () => {
    if (!enabled || reducedMotionQuery.matches || isWorkshopOpen() || isDrawerOpen()) return;
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const applyEnabledState = () => {
    if (enabled) {
      canvas.style.opacity = '';
      buildGrid();
      drawFrame();
      if (pointerInside && !overPlate) {
        ensureLoop();
      }
    } else {
      stopLoop();
      ctx.clearRect(0, 0, width, height);
      canvas.style.opacity = '0';
    }
  };

  isGraticuleEnabledFn = () => enabled;
  toggleGraticuleFn = () => {
    enabled = !enabled;
    try {
      window.localStorage.setItem(GRATICULE_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {}
    applyEnabledState();
    return enabled;
  };

  // Initial draw
  buildGrid();
  if (enabled) {
    drawFrame();
  } else {
    canvas.style.opacity = '0';
  }

  // Resize listener (always keep static grid crisp)
  window.addEventListener(
    'resize',
    () => {
      if (!enabled) return;
      buildGrid();
      drawFrame();
      if (pointerInside && !overPlate && !reducedMotionQuery.matches) {
        ensureLoop();
      }
    },
    { passive: true }
  );

  // Respect reduced motion: never attach animation listeners
  if (reducedMotionQuery.matches) {
    return;
  }

  const updateTarget = (clientX: number, clientY: number, ignorePlate = false) => {
    targetX = clientX;
    targetY = clientY;

    if (!pointerInside) {
      curX = targetX;
      curY = targetY;
      pointerInside = true;
    }

    targetStrength = !ignorePlate && overPlate ? 0 : 1;
    ensureLoop();
  };

  const updateTargetFromEvent = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    updateTarget(event.clientX, event.clientY, false);
  };

  const updateTargetFromTouch = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (!touch) return;
    updateTarget(touch.clientX, touch.clientY, true);
  };

  const releaseTarget = () => {
    pointerInside = false;
    overPlate = false;
    targetStrength = 0;
    ensureLoop();
  };

  window.addEventListener('pointermove', updateTargetFromEvent, { passive: true });
  window.addEventListener('touchstart', updateTargetFromTouch, { passive: true });
  window.addEventListener('touchmove', updateTargetFromTouch, { passive: true });
  window.addEventListener('touchend', (event) => {
    if (event.touches.length === 0) {
      releaseTarget();
    }
  }, { passive: true });
  window.addEventListener('touchcancel', releaseTarget, { passive: true });
  document.documentElement.addEventListener('pointerleave', releaseTarget);

  if (plate) {
    plate.addEventListener('pointerenter', () => {
      overPlate = true;
      targetStrength = 0;
      ensureLoop();
    });
    plate.addEventListener('pointerleave', () => {
      overPlate = false;
      if (pointerInside) {
        targetStrength = 1;
        ensureLoop();
      }
    });
  }

  // Pause immediately when Workshop overlay opens
  onWorkshopStateChange((open) => {
    if (open) {
      stopLoop();
    } else if (pointerInside && !overPlate && !isDrawerOpen()) {
      ensureLoop();
    }
  });

  // Pause immediately when any modal <dialog> (project drawer or command palette) opens
  const drawers = document.querySelectorAll<HTMLDialogElement>('dialog');
  if (drawers.length > 0) {
    const drawerObserver = new MutationObserver(() => {
      if (isDrawerOpen()) {
        stopLoop();
      } else if (pointerInside && !overPlate && !isWorkshopOpen()) {
        ensureLoop();
      }
    });
    for (const drawer of drawers) {
      drawerObserver.observe(drawer, { attributes: true, attributeFilter: ['open'] });
    }
  }
}
