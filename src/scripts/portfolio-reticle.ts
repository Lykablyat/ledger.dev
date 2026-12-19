import { isLabOpen, onLabStateChange } from './lab-wipe';

const OUTER_RADIUS = 136;
const INNER_RADIUS = 108;
const TEXTURE_RADIUS = 158;
const GRID_STEP = 24;
const TICK_COUNT = 48;
const IDLE_TIMEOUT_MS = 800;
const OPACITY_EPS = 0.001;

// Tektronix matte slate
const SLATE_R = 196;
const SLATE_G = 204;
const SLATE_B = 214;

// Amber accent #E86A17
const AMBER_R = 232;
const AMBER_G = 106;
const AMBER_B = 23;

function isDrawerOpen(): boolean {
  return Boolean(document.querySelector('dialog[open]'));
}

export function initPortfolioReticle(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-portfolio-bg]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotionQuery.matches) {
    return;
  }

  let width = 0;
  let height = 0;
  let dpr = 1;

  let rafId = 0;
  let lastTime = 0;
  let idleTimer = 0;

  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let hasPosition = false;

  let velAngle = 0;
  let velMag = 0;

  let opacity = 0;
  let targetOpacity = 0;
  let overDenseSurface = false;
  let pointerInWindow = false;

  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const clearCanvas = () => {
    ctx.clearRect(0, 0, width, height);
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const clearIdleTimer = () => {
    if (idleTimer) {
      window.clearTimeout(idleTimer);
      idleTimer = 0;
    }
  };

  const drawReticle = () => {
    clearCanvas();
    if (opacity < OPACITY_EPS) return;

    ctx.save();

    // 1. Faint underlying technical dot grid revealed ONLY inside the soft radial mask
    const startX = Math.floor((curX - TEXTURE_RADIUS) / GRID_STEP) * GRID_STEP;
    const endX = Math.ceil((curX + TEXTURE_RADIUS) / GRID_STEP) * GRID_STEP;
    const startY = Math.floor((curY - TEXTURE_RADIUS) / GRID_STEP) * GRID_STEP;
    const endY = Math.ceil((curY + TEXTURE_RADIUS) / GRID_STEP) * GRID_STEP;

    const texRadSq = TEXTURE_RADIUS * TEXTURE_RADIUS;
    for (let gy = startY; gy <= endY; gy += GRID_STEP) {
      const dy = gy - curY;
      for (let gx = startX; gx <= endX; gx += GRID_STEP) {
        const dx = gx - curX;
        const distSq = dx * dx + dy * dy;
        if (distSq > texRadSq) continue;

        const dist = Math.sqrt(distSq);
        const norm = dist / TEXTURE_RADIUS;
        const falloff = (1 - norm) * (1 - norm);
        const alpha = falloff * 0.14 * opacity;
        if (alpha < 0.004) continue;

        ctx.fillStyle = `rgba(${SLATE_R}, ${SLATE_G}, ${SLATE_B}, ${alpha.toFixed(3)})`;
        ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
      }
    }

    // 2. Concentric hairline rings (airy, open center for 100% text legibility)
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${SLATE_R}, ${SLATE_G}, ${SLATE_B}, ${(0.08 * opacity).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(curX, curY, INNER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${SLATE_R}, ${SLATE_G}, ${SLATE_B}, ${(0.06 * opacity).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(curX, curY, OUTER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Radial micro-ticks with cardinal & directional velocity amber accents
    ctx.lineCap = 'round';
    const step = (Math.PI * 2) / TICK_COUNT;
    const dirStrength = Math.min(1, velMag / 14);

    for (let i = 0; i < TICK_COUNT; i++) {
      const angle = i * step;
      const isCardinal = i % (TICK_COUNT / 4) === 0;
      const isMajor = i % (TICK_COUNT / 8) === 0;

      // Directional velocity glint along outer rim
      let angleDiff = Math.abs(angle - velAngle);
      if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
      const dirWeight = dirStrength * Math.exp(-(angleDiff * angleDiff) / 0.28);

      const tickLen = isCardinal ? 10 : isMajor ? 8 : 6;
      const r0 = OUTER_RADIUS - tickLen * 0.5;
      const r1 = OUTER_RADIUS + tickLen * 0.5;

      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const amberMix = Math.min(1, (isCardinal ? 0.55 : 0) + dirWeight * 0.85);
      const r = Math.round(SLATE_R + (AMBER_R - SLATE_R) * amberMix);
      const g = Math.round(SLATE_G + (AMBER_G - SLATE_G) * amberMix);
      const b = Math.round(SLATE_B + (AMBER_B - SLATE_B) * amberMix);

      const baseAlpha = isCardinal ? 0.34 : isMajor ? 0.2 : 0.13;
      const tickAlpha = Math.min(0.68, baseAlpha + dirWeight * 0.35) * opacity;

      ctx.lineWidth = isCardinal ? 1.5 : 1;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${tickAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(curX + cos * r0, curY + sin * r0);
      ctx.lineTo(curX + cos * r1, curY + sin * r1);
      ctx.stroke();
    }

    // 4. Four faint inner cardinal index marks (keeps center completely open)
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = `rgba(${AMBER_R}, ${AMBER_G}, ${AMBER_B}, ${(0.28 * opacity).toFixed(3)})`;
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI * 0.5);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(curX + cos * (INNER_RADIUS - 4), curY + sin * (INNER_RADIUS - 4));
      ctx.lineTo(curX + cos * (INNER_RADIUS + 4), curY + sin * (INNER_RADIUS + 4));
      ctx.stroke();
    }

    ctx.restore();
  };

  const tick = (now: number) => {
    if (isLabOpen() || isDrawerOpen()) {
      opacity = 0;
      targetOpacity = 0;
      clearCanvas();
      stopLoop();
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001)) : 1 / 60;
    lastTime = now;

    const prevX = curX;
    const prevY = curY;

    const posLerp = 1 - Math.exp(-dt * 9.5);
    const opLerp = 1 - Math.exp(-dt * (targetOpacity > opacity ? 10 : 4.5));

    curX += (targetX - curX) * posLerp;
    curY += (targetY - curY) * posLerp;
    opacity += (targetOpacity - opacity) * opLerp;

    const dx = curX - prevX;
    const dy = curY - prevY;
    const instMag = Math.hypot(dx, dy) / (dt * 60);
    if (instMag > 0.25) {
      velAngle = Math.atan2(dy, dx);
    }
    velMag += (instMag - velMag) * (1 - Math.exp(-dt * 8));

    if (Math.abs(targetOpacity - opacity) < OPACITY_EPS) {
      opacity = targetOpacity;
    }

    drawReticle();

    const posSettled = Math.hypot(targetX - curX, targetY - curY) < 0.2;
    const opSettled = opacity === targetOpacity;
    const velSettled = velMag < 0.1;

    if (!opSettled || (opacity > OPACITY_EPS && (!posSettled || !velSettled))) {
      rafId = requestAnimationFrame(tick);
    } else {
      if (opacity < OPACITY_EPS) {
        clearCanvas();
      }
      stopLoop();
    }
  };

  const ensureLoop = () => {
    if (isLabOpen() || isDrawerOpen()) return;
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const scheduleIdleFade = () => {
    clearIdleTimer();
    idleTimer = window.setTimeout(() => {
      targetOpacity = 0;
      ensureLoop();
    }, IDLE_TIMEOUT_MS);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    if (isLabOpen() || isDrawerOpen()) return;

    const target = event.target instanceof Element ? event.target : null;
    overDenseSurface = Boolean(target?.closest('[data-hero-plate], dialog[open]'));

    targetX = event.clientX;
    targetY = event.clientY;
    if (!hasPosition) {
      curX = targetX;
      curY = targetY;
      hasPosition = true;
    }

    pointerInWindow = true;
    targetOpacity = overDenseSurface ? 0 : 1;
    scheduleIdleFade();
    ensureLoop();
  };

  const onPointerLeaveWindow = () => {
    pointerInWindow = false;
    overDenseSurface = false;
    clearIdleTimer();
    targetOpacity = 0;
    ensureLoop();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeaveWindow);
  window.addEventListener('blur', onPointerLeaveWindow);

  // Pause immediately when Blueprint Lab opens
  onLabStateChange((open) => {
    if (open) {
      clearIdleTimer();
      opacity = 0;
      targetOpacity = 0;
      clearCanvas();
      stopLoop();
    }
  });

  // Pause immediately when a project detail drawer <dialog> opens
  const drawers = document.querySelectorAll<HTMLDialogElement>('dialog.project-drawer');
  if (drawers.length > 0) {
    const drawerObserver = new MutationObserver(() => {
      if (isDrawerOpen()) {
        clearIdleTimer();
        opacity = 0;
        targetOpacity = 0;
        clearCanvas();
        stopLoop();
      } else if (pointerInWindow && !overDenseSurface) {
        scheduleIdleFade();
      }
    });
    for (const drawer of drawers) {
      drawerObserver.observe(drawer, { attributes: true, attributeFilter: ['open'] });
    }
  }
}
