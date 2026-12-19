import { createDrawerIrisController } from './drawer-iris';

interface ProjectSpec {
  label: string;
  value: string;
}

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;

  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  dialog.close();
}

function parseJsonAttribute<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

let openProjectByIdFn: ((projectId: string) => boolean) | null = null;
let closeProjectDrawerFn: (() => void) | null = null;

export function openProjectById(projectId: string): boolean {
  return openProjectByIdFn?.(projectId) ?? false;
}

export function closeProjectDrawer(): void {
  closeProjectDrawerFn?.();
}

export function initProjectArchive(): void {
  const tablist = document.querySelector<HTMLElement>('[data-archive-tablist]');
  const tabpanel = document.querySelector<HTMLElement>('[data-archive-tabpanel]');
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-filter-tab]'));
  const items = Array.from(document.querySelectorAll<HTMLLIElement>('[data-archive-item]'));
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-project-trigger]'));
  const countEl = document.querySelector<HTMLElement>('[data-archive-count]');
  const emptyEl = document.querySelector<HTMLElement>('[data-archive-empty]');

  const previewCard = document.querySelector<HTMLElement>('[data-preview-card]');
  const previewSchematic = document.querySelector<HTMLElement>('[data-preview-schematic]');
  const previewStatus = document.querySelector<HTMLElement>('[data-preview-status]');
  const previewYear = document.querySelector<HTMLElement>('[data-preview-year]');
  const previewSummary = document.querySelector<HTMLElement>('[data-preview-summary]');
  const previewSpecs = document.querySelector<HTMLElement>('[data-preview-specs]');

  const drawer = document.querySelector<HTMLDialogElement>('[data-project-drawer]');
  const drawerKicker = document.querySelector<HTMLElement>('[data-drawer-kicker]');
  const drawerTitle = document.querySelector<HTMLElement>('[data-drawer-title]');
  const drawerClose = document.querySelector<HTMLButtonElement>('[data-drawer-close]');
  const drawerSchematic = document.querySelector<HTMLElement>('[data-drawer-schematic]');
  const drawerSpecs = document.querySelector<HTMLElement>('[data-drawer-specs]');
  const drawerStack = document.querySelector<HTMLElement>('[data-drawer-stack]');
  const drawerProse = document.querySelector<HTMLElement>('[data-drawer-prose]');
  const drawerMeta = document.querySelector<HTMLElement>('[data-drawer-meta]');
  const drawerGithub = document.querySelector<HTMLAnchorElement>('[data-drawer-github]');
  const drawerGithubLabel = document.querySelector<HTMLElement>('[data-drawer-github-label]');
  const drawerIris = createDrawerIrisController();

  // ---------------------------------------------------------------------------
  // 1. Tab Pill Glide & Category Filtering
  // ---------------------------------------------------------------------------
  let activeIndex = 0;

  const positionPill = (tab: HTMLButtonElement) => {
    if (!tablist) return;
    const left = tab.offsetLeft;
    const right = Math.max(4, tablist.clientWidth - left - tab.offsetWidth);
    const top = tab.offsetTop;
    const bottom = Math.max(4, tablist.clientHeight - top - tab.offsetHeight);

    tablist.style.setProperty('--pill-left', `${left}px`);
    tablist.style.setProperty('--pill-right', `${right}px`);
    tablist.style.setProperty('--pill-top', `${top}px`);
    tablist.style.setProperty('--pill-bottom', `${bottom}px`);
  };

  const listEl = document.querySelector<HTMLElement>('[data-archive-list]');
  let lockedListHeight = 0;

  const lockFullListHeight = () => {
    if (!listEl) return;
    let total = 0;
    for (const item of items) {
      const inner = item.querySelector<HTMLElement>('.archive-item-inner');
      if (inner) total += inner.scrollHeight;
    }
    if (total > 0) {
      lockedListHeight = Math.ceil(total);
      listEl.style.minHeight = `${lockedListHeight}px`;
    }
  };

  const applyFilter = (category: string) => {
    let visibleCount = 0;
    for (const item of items) {
      const cats = (item.dataset.categories ?? '').split(',').map((s) => s.trim());
      const matches = category === 'All' || cats.includes(category);
      item.dataset.filteredOut = matches ? 'false' : 'true';
      item.setAttribute('aria-hidden', matches ? 'false' : 'true');
      const btn = item.querySelector<HTMLButtonElement>('[data-project-trigger]');
      if (btn) {
        btn.tabIndex = matches ? 0 : -1;
      }
      if (matches) visibleCount += 1;
    }

    if (countEl) {
      countEl.textContent = `${visibleCount} ${visibleCount === 1 ? 'project' : 'projects'}`;
    }
    if (emptyEl) {
      emptyEl.hidden = visibleCount > 0;
    }
    if (previewCard) {
      previewCard.dataset.visible = 'false';
    }
  };

  lockFullListHeight();
  window.addEventListener('resize', lockFullListHeight, { passive: true });

  const selectTab = (nextIndex: number, moveFocus = false) => {
    const clampedIndex = (nextIndex + tabs.length) % tabs.length;
    const nextTab = tabs[clampedIndex];
    if (!nextTab) return;

    if (tablist) {
      tablist.dataset.dir = clampedIndex >= activeIndex ? 'ltr' : 'rtl';
    }

    tabs.forEach((tab, idx) => {
      const selected = idx === clampedIndex;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    });

    activeIndex = clampedIndex;
    positionPill(nextTab);
    if (tabpanel && nextTab.id) {
      tabpanel.setAttribute('aria-labelledby', nextTab.id);
    }
    applyFilter(nextTab.dataset.filterTab ?? 'All');
    nextTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    if (moveFocus) {
      nextTab.focus();
    }
  };

  if (tablist && tabs.length > 0) {
    positionPill(tabs[0]);
    requestAnimationFrame(() => {
      tablist.dataset.ready = 'true';
    });

    const observer = new ResizeObserver(() => {
      const currentTab = tabs[activeIndex];
      if (currentTab) positionPill(currentTab);
    });
    observer.observe(tablist);

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => selectTab(idx));
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          selectTab(idx + 1, true);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          selectTab(idx - 1, true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          selectTab(0, true);
        } else if (event.key === 'End') {
          event.preventDefault();
          selectTab(tabs.length - 1, true);
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Desktop Hover Preview Card
  // ---------------------------------------------------------------------------
  const canHoverPreview = () =>
    window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)').matches;

  const hidePreview = () => {
    if (previewCard) {
      previewCard.dataset.visible = 'false';
    }
  };

  const showPreview = (trigger: HTMLButtonElement) => {
    if (!canHoverPreview() || !previewCard) return;

    const projectId = trigger.dataset.projectTrigger;
    if (!projectId) return;

    const schematicTpl = document.getElementById(
      `project-schematic-${projectId}`
    ) as HTMLTemplateElement | null;

    if (previewSchematic && schematicTpl) {
      previewSchematic.replaceChildren(schematicTpl.content.cloneNode(true));
    }
    if (previewStatus) previewStatus.textContent = trigger.dataset.status ?? '';
    if (previewYear) previewYear.textContent = trigger.dataset.year ?? '';
    if (previewSummary) previewSummary.textContent = trigger.dataset.summary ?? '';

    if (previewSpecs) {
      const specs = parseJsonAttribute<ProjectSpec[]>(trigger.dataset.specs, []);
      const frag = document.createDocumentFragment();
      for (const spec of specs.slice(0, 3)) {
        const row = document.createElement('div');
        row.className = 'preview-spec-row';
        const dt = document.createElement('dt');
        dt.textContent = spec.label;
        const dd = document.createElement('dd');
        dd.textContent = spec.value;
        row.append(dt, dd);
        frag.appendChild(row);
      }
      previewSpecs.replaceChildren(frag);
    }

    const rowRect = trigger.getBoundingClientRect();
    const cardHeight = previewCard.offsetHeight || 340;
    const minY = 76;
    const maxY = Math.max(minY, window.innerHeight - cardHeight - 20);
    const targetY = Math.min(maxY, Math.max(minY, rowRect.top - cardHeight * 0.25));

    previewCard.style.setProperty('--preview-y', `${Math.round(targetY)}px`);
    previewCard.dataset.visible = 'true';
  };

  if (listEl) {
    listEl.addEventListener('mouseleave', hidePreview);
  }
  window.addEventListener('scroll', hidePreview, { passive: true });

  // ---------------------------------------------------------------------------
  // 3. Slide-Over Project Detail Drawer (<dialog>)
  // ---------------------------------------------------------------------------
  const openDrawer = (trigger: HTMLButtonElement) => {
    if (!drawer) return;

    const projectId = trigger.dataset.projectTrigger;
    if (!projectId) return;

    hidePreview();
    drawer.removeAttribute('data-closing');

    const title = trigger.dataset.title ?? '';
    const domain = trigger.dataset.domain ?? '';
    const status = trigger.dataset.status ?? '';
    const year = trigger.dataset.year ?? '';
    const github = trigger.dataset.github ?? '';
    const githubLabel = trigger.dataset.githubLabel ?? '';
    const specs = parseJsonAttribute<ProjectSpec[]>(trigger.dataset.specs, []);
    const stack = parseJsonAttribute<string[]>(trigger.dataset.stack, []);

    if (drawerKicker) drawerKicker.textContent = `${domain} · ${year}`;
    if (drawerTitle) drawerTitle.textContent = title;
    if (drawerMeta) drawerMeta.textContent = status;

    if (drawerGithub) {
      if (github) {
        drawerGithub.href = github;
        drawerGithub.hidden = false;
        drawerGithub.classList.toggle('btn-primary', !githubLabel);
        drawerGithub.classList.toggle('btn-secondary', Boolean(githubLabel));
        if (drawerGithubLabel) {
          drawerGithubLabel.textContent = githubLabel || 'View on GitHub';
        }
      } else {
        drawerGithub.hidden = true;
        drawerGithub.removeAttribute('href');
      }
    }

    const schematicTpl = document.getElementById(
      `project-schematic-${projectId}`
    ) as HTMLTemplateElement | null;
    if (drawerSchematic && schematicTpl) {
      drawerSchematic.replaceChildren(schematicTpl.content.cloneNode(true));
    }

    if (drawerSpecs) {
      const specsFrag = document.createDocumentFragment();
      for (const spec of specs) {
        const box = document.createElement('div');
        box.className = 'drawer-spec-box';
        const dt = document.createElement('dt');
        dt.textContent = spec.label;
        const dd = document.createElement('dd');
        dd.textContent = spec.value;
        box.append(dt, dd);
        specsFrag.appendChild(box);
      }
      drawerSpecs.replaceChildren(specsFrag);
    }

    if (drawerStack) {
      const stackFrag = document.createDocumentFragment();
      for (const tag of stack) {
        const chip = document.createElement('span');
        chip.className = 'spec-tag';
        chip.textContent = tag;
        stackFrag.appendChild(chip);
      }
      drawerStack.replaceChildren(stackFrag);
    }

    const docTpl = document.getElementById(
      `project-doc-${projectId}`
    ) as HTMLTemplateElement | null;
    if (drawerProse && docTpl) {
      drawerProse.replaceChildren(docTpl.content.cloneNode(true));
    }

    const bodyEl = drawer.querySelector<HTMLElement>('.drawer-body');
    if (bodyEl) bodyEl.scrollTop = 0;

    const schematicId = trigger.dataset.schematic ?? 'aegis-bio';
    const screenshotUrl = trigger.dataset.screenshot ?? '';
    drawer.showModal();
    requestAnimationFrame(() => {
      drawerIris.activate({
        schematicId: schematicId as Parameters<typeof drawerIris.activate>[0]['schematicId'],
        title,
        screenshotUrl: screenshotUrl || undefined,
      });
    });
  };

  triggers.forEach((trigger) => {
    trigger.addEventListener('mouseenter', () => showPreview(trigger));
    trigger.addEventListener('focus', () => showPreview(trigger));
    trigger.addEventListener('blur', hidePreview);
    trigger.addEventListener('click', () => openDrawer(trigger));
  });

  if (drawer) {
    if (drawerClose) {
      drawerClose.addEventListener('click', () => {
        void closeTopLayer(drawer);
      });
    }

    // Route Esc cancel through animated close helper for non-Chromium browsers
    drawer.addEventListener('cancel', (event) => {
      event.preventDefault();
      void closeTopLayer(drawer);
    });

    drawer.addEventListener('close', () => {
      drawer.returnValue = '';
      drawerIris.deactivate();
    });

    // Progressive-enhancement light-dismiss for browsers without <dialog closedby="any">
    const outsideDialog = (event: PointerEvent) => {
      const rect = drawer.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    drawer.addEventListener('pointerdown', (event) => {
      pressedOutside = outsideDialog(event);
    });
    drawer.addEventListener('pointerup', (event) => {
      if (pressedOutside && outsideDialog(event)) {
        if (!('closedBy' in HTMLDialogElement.prototype) || !supportsTopLayerExit()) {
          void closeTopLayer(drawer);
        }
      }
      pressedOutside = false;
    });
  }

  openProjectByIdFn = (projectId: string) => {
    const trigger = triggers.find((btn) => btn.dataset.projectTrigger === projectId);
    if (!trigger) return false;

    const item = trigger.closest<HTMLLIElement>('[data-archive-item]');
    if (item && item.dataset.filteredOut === 'true') {
      const allTabIdx = tabs.findIndex((t) => t.dataset.filterTab === 'All');
      if (allTabIdx >= 0) selectTab(allTabIdx);
    }

    const archiveSection = document.getElementById('archive');
    if (archiveSection) {
      archiveSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    trigger.scrollIntoView({ behavior: 'smooth', block: 'center' });
    openDrawer(trigger);
    return true;
  };

  closeProjectDrawerFn = () => {
    if (drawer && drawer.open) {
      void closeTopLayer(drawer);
    }
  };
}
