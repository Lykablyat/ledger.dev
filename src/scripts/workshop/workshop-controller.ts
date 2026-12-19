import { closeWorkshop, isWorkshopOpen, onWorkshopStateChange, openWorkshop } from '../workshop-wipe';
import { WORKSHOP_TOOLS } from './registry';
import type { WorkshopToolHandle } from './types';
import { createWaveDock } from './wave-dock';

let openToolFn: ((slugOrId?: string) => void) | null = null;
let getActiveSlugFn: (() => string) | null = null;

function parseWorkshopHash(hash: string): { isWorkshop: boolean; toolIndex: number | null } {
  const cleaned = hash.replace(/^#/, '').trim().toLowerCase();
  if (cleaned === 'workshop' || cleaned === 'workshop/') {
    return { isWorkshop: true, toolIndex: 0 };
  }
  if (cleaned.startsWith('workshop/')) {
    const slug = cleaned.slice('workshop/'.length).replace(/\/+$/, '');
    const idx = WORKSHOP_TOOLS.findIndex(
      (t) => t.slug.toLowerCase() === slug || t.id.toLowerCase() === slug
    );
    return { isWorkshop: true, toolIndex: idx >= 0 ? idx : 0 };
  }
  return { isWorkshop: false, toolIndex: null };
}

function syncWorkshopHash(open: boolean, index: number): void {
  const current = window.location.hash;
  if (open) {
    const entry = WORKSHOP_TOOLS[index];
    if (!entry) return;
    const target = `#workshop/${entry.slug}`;
    if (current.toLowerCase() !== target.toLowerCase()) {
      window.history.replaceState(null, '', target);
    }
  } else if (current.toLowerCase().startsWith('#workshop')) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

export function openWorkshopTool(slugOrId?: string): void {
  openToolFn?.(slugOrId);
}

export function getActiveWorkshopSlug(): string {
  return getActiveSlugFn?.() ?? WORKSHOP_TOOLS[0]?.slug ?? 'md';
}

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
  let applyingHash = false;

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

  const selectTool = (index: number, options?: { syncHash?: boolean }) => {
    const clamped = Math.max(0, Math.min(WORKSHOP_TOOLS.length - 1, index));
    const shouldSyncHash = (options?.syncHash ?? true) && !applyingHash;
    if (clamped === activeIndex && activeHandle) {
      syncCaption();
      if (shouldSyncHash && isWorkshopOpen()) {
        syncWorkshopHash(true, activeIndex);
      }
      return;
    }
    activeIndex = clamped;
    dock.setSelectedIndex(activeIndex);
    if (isWorkshopOpen() && !document.hidden) {
      if (shouldSyncHash) {
        syncWorkshopHash(true, activeIndex);
      }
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
    onSelect: (idx) => selectTool(idx),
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
    if (!applyingHash) {
      syncWorkshopHash(open, activeIndex);
    }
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

  openToolFn = (slugOrId?: string) => {
    if (slugOrId) {
      const key = slugOrId.toLowerCase();
      const idx = WORKSHOP_TOOLS.findIndex(
        (t) => t.slug.toLowerCase() === key || t.id.toLowerCase() === key
      );
      if (idx >= 0) {
        activeIndex = idx;
        dock.setSelectedIndex(activeIndex);
        syncCaption();
      }
    }
    if (isWorkshopOpen()) {
      selectTool(activeIndex, { syncHash: true });
    } else {
      openWorkshop();
      syncWorkshopHash(true, activeIndex);
    }
  };

  getActiveSlugFn = () => WORKSHOP_TOOLS[activeIndex]?.slug ?? 'md';

  const applyHash = (initial: boolean) => {
    const parsed = parseWorkshopHash(window.location.hash);
    if (parsed.isWorkshop) {
      const targetIndex = parsed.toolIndex ?? 0;
      applyingHash = true;
      try {
        activeIndex = targetIndex;
        dock.setSelectedIndex(activeIndex);
        syncCaption();
        if (!isWorkshopOpen()) {
          openWorkshop();
        } else {
          void mountActive();
        }
      } finally {
        applyingHash = false;
      }
      if (initial) {
        syncWorkshopHash(true, activeIndex);
      }
    } else if (!initial && isWorkshopOpen()) {
      applyingHash = true;
      try {
        closeWorkshop();
      } finally {
        applyingHash = false;
      }
    }
  };

  window.addEventListener('hashchange', () => applyHash(false));

  syncCaption();
  applyHash(true);
}
