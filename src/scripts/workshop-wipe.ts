type WorkshopStateListener = (open: boolean) => void;

let workshopOpen = false;
const listeners = new Set<WorkshopStateListener>();

let openFn: (() => void) | null = null;
let closeFn: ((options?: { restoreFocus?: boolean }) => void) | null = null;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function notifyListeners(open: boolean): void {
  for (const listener of listeners) {
    listener(open);
  }
}

export function isWorkshopOpen(): boolean {
  return workshopOpen;
}

export function onWorkshopStateChange(listener: WorkshopStateListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function openWorkshop(): void {
  openFn?.();
}

export function closeWorkshop(options?: { restoreFocus?: boolean }): void {
  closeFn?.(options);
}

export function initWorkshopWipe(): void {
  const layer = document.querySelector<HTMLElement>('[data-workshop-layer]');
  const seam = document.querySelector<HTMLElement>('[data-workshop-seam]');
  const openHandle = document.querySelector<HTMLButtonElement>('[data-workshop-handle-open]');
  const closeHandle = document.querySelector<HTMLButtonElement>('[data-workshop-handle-close]');
  const openButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-workshop-open]'));
  const closeButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-workshop-close]'));

  if (!layer || !openHandle || !closeHandle) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const backgroundLandmarks = [
    document.getElementById('main-content'),
  ].filter((el): el is HTMLElement => Boolean(el));

  let lastTrigger: HTMLElement | null = null;
  let closeTimer = 0;

  const setClipPercent = (percent: number) => {
    const clamped = clamp(percent, 0, 100);
    const val = `${clamped.toFixed(3)}%`;
    layer.style.setProperty('--workshop-clip', val);
    if (seam) {
      seam.style.setProperty('--workshop-clip', val);
    }
  };

  const setExpandedState = (expanded: boolean) => {
    const attr = expanded ? 'true' : 'false';
    openHandle.setAttribute('aria-expanded', attr);
    closeHandle.setAttribute('aria-expanded', attr);
    for (const btn of openButtons) {
      btn.setAttribute('aria-expanded', attr);
    }
  };

  const setBackgroundInert = (inertValue: boolean) => {
    for (const el of backgroundLandmarks) {
      if (inertValue) {
        el.setAttribute('inert', '');
      } else {
        el.removeAttribute('inert');
      }
    }
    if (inertValue) {
      openHandle.setAttribute('inert', '');
    } else {
      openHandle.removeAttribute('inert');
    }
  };

  const finishClose = () => {
    window.clearTimeout(closeTimer);
    if (workshopOpen) return;
    layer.dataset.open = 'false';
    layer.dataset.peeking = 'false';
    delete layer.dataset.motion;
    layer.setAttribute('inert', '');
    if (seam) {
      seam.dataset.active = 'false';
    }
  };

  const performOpen = (fromTrigger?: HTMLElement | null) => {
    window.clearTimeout(closeTimer);
    if (fromTrigger) {
      lastTrigger = fromTrigger;
    } else if (!lastTrigger && document.activeElement instanceof HTMLElement) {
      lastTrigger = document.activeElement;
    }

    const wasOpen = workshopOpen;
    workshopOpen = true;
    layer.removeAttribute('inert');
    layer.dataset.peeking = 'false';
    layer.dataset.dragging = 'false';
    layer.dataset.motion = reducedMotionQuery.matches ? 'fade' : 'open';
    layer.dataset.open = 'true';

    setBackgroundInert(true);
    setExpandedState(true);

    if (seam) {
      seam.dataset.active = reducedMotionQuery.matches ? 'false' : 'true';
    }

    requestAnimationFrame(() => {
      setClipPercent(0);
    });

    if (!wasOpen) {
      notifyListeners(true);
    }

    const focusTarget = layer.querySelector<HTMLElement>('[data-workshop-dock-canvas]') ?? closeHandle;
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  };

  const performClose = (options?: { restoreFocus?: boolean }) => {
    const restoreFocus = options?.restoreFocus ?? true;
    window.clearTimeout(closeTimer);
    const wasOpen = workshopOpen;
    workshopOpen = false;

    layer.dataset.dragging = 'false';
    layer.dataset.peeking = 'false';
    layer.dataset.motion = reducedMotionQuery.matches ? 'fade' : 'close';
    layer.dataset.open = 'false';

    setBackgroundInert(false);
    setExpandedState(false);

    if (seam) {
      seam.dataset.active = reducedMotionQuery.matches ? 'false' : 'true';
    }

    setClipPercent(100);

    if (wasOpen) {
      notifyListeners(false);
    }

    const delay = reducedMotionQuery.matches ? 160 : 240;
    closeTimer = window.setTimeout(finishClose, delay);

    if (restoreFocus) {
      if (lastTrigger && lastTrigger.isConnected) {
        lastTrigger.focus({ preventScroll: true });
      } else {
        openHandle.focus({ preventScroll: true });
      }
    }
    lastTrigger = null;
  };

  openFn = () => performOpen(null);
  closeFn = (options) => performClose(options);

  layer.addEventListener('transitionend', (event) => {
    if (event.target === layer && !workshopOpen && (event.propertyName === 'clip-path' || event.propertyName === 'opacity')) {
      finishClose();
    }
  });

  // Bind click triggers
  for (const btn of openButtons) {
    btn.addEventListener('click', () => performOpen(btn));
  }
  for (const btn of closeButtons) {
    btn.addEventListener('click', () => performClose());
  }

  // Bind drag + click fallback on edge handles
  const bindHandle = (handle: HTMLButtonElement, startOpen: boolean) => {
    let dragging = false;
    let moved = false;
    let pointerId = -1;
    let startX = 0;
    let lastX = 0;
    let lastTime = 0;
    let vx = 0;
    let progress = startOpen ? 1 : 0;

    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      window.clearTimeout(closeTimer);
      dragging = true;
      moved = false;
      pointerId = event.pointerId;
      startX = event.clientX;
      lastX = event.clientX;
      lastTime = performance.now();
      vx = 0;
      progress = startOpen ? 1 : 0;
      handle.setPointerCapture(pointerId);

      if (reducedMotionQuery.matches) return;

      layer.dataset.dragging = 'true';
      delete layer.dataset.motion;
      if (!startOpen) {
        layer.removeAttribute('inert');
        layer.dataset.peeking = 'true';
      }
      if (seam) {
        seam.dataset.active = 'true';
      }
    });

    handle.addEventListener('pointermove', (event) => {
      if (!dragging || event.pointerId !== pointerId) return;
      if (reducedMotionQuery.matches) {
        if (Math.abs(event.clientX - startX) > 10) moved = true;
        return;
      }

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      vx = (event.clientX - lastX) / dt;
      lastX = event.clientX;
      lastTime = now;

      if (Math.abs(event.clientX - startX) > 6) {
        moved = true;
      }

      const vw = Math.max(1, window.innerWidth);
      progress = clamp(1 - event.clientX / vw, 0, 1);
      setClipPercent((1 - progress) * 100);
    });

    const endDrag = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      if (handle.hasPointerCapture(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }

      layer.dataset.dragging = 'false';

      if (!moved) {
        if (startOpen) {
          performClose();
        } else {
          performOpen(handle);
        }
        return;
      }

      if (reducedMotionQuery.matches) {
        if (startOpen) {
          performClose();
        } else {
          performOpen(handle);
        }
        return;
      }

      if (!startOpen) {
        const shouldOpen = progress >= 0.35 || (vx < -0.45 && progress > 0.12);
        if (shouldOpen) {
          performOpen(handle);
        } else {
          performClose();
        }
      } else {
        const shouldClose = progress <= 0.65 || (vx > 0.45 && progress < 0.88);
        if (shouldClose) {
          performClose();
        } else {
          performOpen(handle);
        }
      }
    };

    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
  };

  bindHandle(openHandle, false);
  bindHandle(closeHandle, true);

  // Esc closes Workshop when open and no <dialog open> is active
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !workshopOpen) return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    performClose();
  });

  setClipPercent(100);
}
