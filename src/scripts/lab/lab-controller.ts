import { isLabOpen, onLabStateChange } from '../lab-wipe';
import { LAB_SPECIMENS } from './registry';
import type { LabSpecimenHandle } from './types';
import { createWaveDock } from './wave-dock';

export function initLabController(): void {
  const layer = document.querySelector<HTMLElement>('[data-lab-layer]');
  const stage = document.querySelector<HTMLElement>('[data-lab-stage]');
  const titleEl = document.querySelector<HTMLElement>('[data-lab-title]');
  const subtitleEl = document.querySelector<HTMLElement>('[data-lab-subtitle]');
  const dockCanvas = document.querySelector<HTMLCanvasElement>('[data-lab-dock-canvas]');
  const captionPrefixEl = document.querySelector<HTMLElement>('[data-lab-caption-prefix]');
  const captionNameEl = document.querySelector<HTMLElement>('[data-lab-caption-name]');

  if (!layer || !stage || !dockCanvas || LAB_SPECIMENS.length === 0) return;

  // Lazy instance map: specimens keep internal state when revisiting, but ONLY the active
  // specimen is ever mounted & ticking. Inactive specimens are strictly unmounted.
  const instances = new Map<string, LabSpecimenHandle>();
  let activeIndex = 0;
  let hoveredIndex: number | null = null;
  let activeHandle: LabSpecimenHandle | null = null;

  const getSpecimen = (index: number): LabSpecimenHandle => {
    const entry = LAB_SPECIMENS[index];
    let handle = instances.get(entry.id);
    if (!handle) {
      handle = entry.create(stage);
      instances.set(entry.id, handle);
    }
    return handle;
  };

  const syncHeaderAndCaption = () => {
    const activeEntry = LAB_SPECIMENS[activeIndex];
    if (titleEl) titleEl.textContent = activeEntry.label;
    if (subtitleEl) subtitleEl.textContent = activeEntry.subtitle;

    const previewIdx = hoveredIndex !== null ? hoveredIndex : activeIndex;
    const previewEntry = LAB_SPECIMENS[previewIdx];
    const isSwitch = hoveredIndex !== null && hoveredIndex !== activeIndex;
    if (captionPrefixEl) {
      captionPrefixEl.textContent = isSwitch ? 'SWITCH TO' : 'ACTIVE';
      captionPrefixEl.dataset.mode = isSwitch ? 'switch' : 'active';
    }
    if (captionNameEl) {
      captionNameEl.textContent = previewEntry.label;
    }
  };

  const unmountActive = () => {
    if (activeHandle) {
      activeHandle.unmount();
      activeHandle = null;
    }
  };

  const mountActive = () => {
    if (!isLabOpen() || document.hidden) return;
    unmountActive();
    activeHandle = getSpecimen(activeIndex);
    activeHandle.mount();
    syncHeaderAndCaption();
  };

  const selectSpecimen = (index: number) => {
    const clamped = Math.max(0, Math.min(LAB_SPECIMENS.length - 1, index));
    if (clamped === activeIndex && activeHandle) {
      syncHeaderAndCaption();
      return;
    }
    activeIndex = clamped;
    dock.setSelectedIndex(activeIndex);
    if (isLabOpen() && !document.hidden) {
      mountActive();
    } else {
      syncHeaderAndCaption();
    }
  };

  const dock = createWaveDock({
    canvas: dockCanvas,
    items: LAB_SPECIMENS.map((s) => ({
      id: s.id,
      label: s.label,
      glyphId: s.glyphId,
    })),
    initialIndex: activeIndex,
    onSelect: selectSpecimen,
    onHoverChange: (nextHover) => {
      hoveredIndex = nextHover;
      syncHeaderAndCaption();
    },
  });

  const resizeObserver = new ResizeObserver(() => {
    if (!isLabOpen()) return;
    dock.resize();
    activeHandle?.resize();
  });
  resizeObserver.observe(layer);

  // Strict lifecycle gating -> 0% background CPU/GPU/audio drain when Lab is closed or hidden
  onLabStateChange((open) => {
    if (open) {
      mountActive();
      dock.start();
    } else {
      dock.stop();
      unmountActive();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      dock.stop();
      unmountActive();
    } else if (isLabOpen()) {
      mountActive();
      dock.start();
    }
  });

  syncHeaderAndCaption();
}
