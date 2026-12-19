import { isWorkshopOpen, onWorkshopStateChange } from '../workshop-wipe';
import { WORKSHOP_TOOLS } from './registry';
import type { WorkshopToolHandle } from './types';
import { createWaveDock } from './wave-dock';

export function initWorkshopController(): void {
  const layer = document.querySelector<HTMLElement>('[data-workshop-layer]');
  const stage = document.querySelector<HTMLElement>('[data-workshop-stage]');
  const dockCanvas = document.querySelector<HTMLCanvasElement>('[data-workshop-dock-canvas]');
  const captionPrefixEl = document.querySelector<HTMLElement>('[data-workshop-caption-prefix]');
  const captionNameEl = document.querySelector<HTMLElement>('[data-workshop-caption-name]');

  if (!layer || !stage || !dockCanvas || WORKSHOP_TOOLS.length === 0) return;

  // Lazy instance map: tools are loaded via dynamic import() ONLY when selected.
  // Once loaded, each instance preserves its internal state when switching away and back.
  const instances = new Map<string, WorkshopToolHandle>();
  let activeIndex = 0;
  let hoveredIndex: number | null = null;
  let activeHandle: WorkshopToolHandle | null = null;
  let loadToken = 0;

  const syncCaption = () => {
    const previewIdx = hoveredIndex !== null ? hoveredIndex : activeIndex;
    const previewEntry = WORKSHOP_TOOLS[previewIdx];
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

  const showLoading = (label: string) => {
    stage.innerHTML = `<div class="ws-loading"><span>Loading ${label}…</span></div>`;
  };

  const showError = (label: string) => {
    stage.innerHTML = `<div class="ws-loading ws-loading--error"><span>Failed to load ${label}.</span></div>`;
  };

  const mountActive = async () => {
    if (!isWorkshopOpen() || document.hidden) return;
    const myToken = ++loadToken;
    const entry = WORKSHOP_TOOLS[activeIndex];

    unmountActive();
    syncCaption();

    let handle = instances.get(entry.id);
    if (!handle) {
      showLoading(entry.label);
      try {
        const factory = await entry.load();
        if (myToken !== loadToken || !isWorkshopOpen() || document.hidden) return;
        handle = factory(stage);
        instances.set(entry.id, handle);
      } catch {
        if (myToken === loadToken) {
          showError(entry.label);
        }
        return;
      }
    }

    if (myToken !== loadToken || !isWorkshopOpen() || document.hidden) return;
    activeHandle = handle;
    activeHandle.mount();
    syncCaption();
  };

  const selectTool = (index: number) => {
    const clamped = Math.max(0, Math.min(WORKSHOP_TOOLS.length - 1, index));
    if (clamped === activeIndex && activeHandle) {
      syncCaption();
      return;
    }
    activeIndex = clamped;
    dock.setSelectedIndex(activeIndex);
    if (isWorkshopOpen() && !document.hidden) {
      void mountActive();
    } else {
      syncCaption();
    }
  };

  const dock = createWaveDock({
    canvas: dockCanvas,
    items: WORKSHOP_TOOLS.map((t) => ({
      id: t.id,
      label: t.label,
      glyphId: t.glyphId,
    })),
    initialIndex: activeIndex,
    onSelect: selectTool,
    onHoverChange: (nextHover) => {
      hoveredIndex = nextHover;
      syncCaption();
    },
  });

  const resizeObserver = new ResizeObserver(() => {
    if (!isWorkshopOpen()) return;
    dock.resize();
    activeHandle?.resize?.();
  });
  resizeObserver.observe(layer);

  // Strict lifecycle gating -> 0% background CPU/GPU drain when Workshop is closed or hidden
  onWorkshopStateChange((open) => {
    if (open) {
      void mountActive();
      dock.start();
    } else {
      loadToken++;
      dock.stop();
      unmountActive();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loadToken++;
      dock.stop();
      unmountActive();
    } else if (isWorkshopOpen()) {
      void mountActive();
      dock.start();
    }
  });

  syncCaption();
}
