import { isGraticuleEnabled, toggleGraticule } from './hero-graticule';
import { closeProjectDrawer, openProjectById } from './project-archive';
import { WORKSHOP_TOOLS } from './workshop/registry';
import { openWorkshopTool } from './workshop/workshop-controller';
import { closeWorkshop, isWorkshopOpen, openWorkshop } from './workshop-wipe';

type CommandGroup = 'Workshop' | 'Projects' | 'Navigation';

interface CommandItem {
  id: string;
  group: CommandGroup;
  title: string;
  subtitle?: string;
  getHint: () => string;
  keywords: string[];
  run: () => void;
}

const GROUP_ORDER: readonly CommandGroup[] = ['Workshop', 'Projects', 'Navigation'];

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
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  dialog.close();
}

function parseJsonStringArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function subsequenceScore(query: string, text: string): number {
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  let lastMatch = -1;

  for (let ti = 0; ti < text.length && qi < query.length; ti++) {
    if (text[ti] === query[qi]) {
      consecutive = lastMatch === ti - 1 ? consecutive + 1 : 0;
      const isBoundary = ti === 0 || text[ti - 1] === ' ' || text[ti - 1] === '-' || text[ti - 1] === '/';
      score += 10 + consecutive * 8 + (isBoundary ? 14 : 0);
      lastMatch = ti;
      qi++;
    }
  }

  if (qi < query.length) return -1;
  return score - (text.length - query.length) * 0.15;
}

function scoreField(query: string, value: string, weight: number): number {
  const hay = value.toLowerCase();
  if (!hay) return -1;

  if (hay === query) return (1000 + query.length * 10) * weight;
  if (hay.startsWith(query)) return (700 + query.length * 8 - hay.length * 0.2) * weight;

  const boundaryIdx = hay.search(new RegExp(`(?:^|[\\s\\-/])${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  if (boundaryIdx >= 0) return (520 + query.length * 6 - boundaryIdx * 0.5) * weight;

  const subIdx = hay.indexOf(query);
  if (subIdx >= 0) return (360 + query.length * 4 - subIdx * 0.4) * weight;

  const seq = subsequenceScore(query, hay);
  return seq >= 0 ? seq * weight : -1;
}

function fuzzyScore(rawQuery: string, item: CommandItem): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 1;

  const tokens = q.split(/\s+/).filter(Boolean);
  let total = 0;

  for (const token of tokens) {
    let best = Math.max(
      scoreField(token, item.title, 1.0),
      scoreField(token, item.subtitle ?? '', 0.65),
      scoreField(token, item.group, 0.5),
      scoreField(token, item.getHint(), 0.55)
    );
    for (const kw of item.keywords) {
      const kwScore = scoreField(token, kw, 0.72);
      if (kwScore > best) best = kwScore;
    }
    if (best < 0) return -1;
    total += best;
  }

  return total;
}

function buildCommands(): CommandItem[] {
  const commands: CommandItem[] = [];

  for (const tool of WORKSHOP_TOOLS) {
    commands.push({
      id: `ws-${tool.slug}`,
      group: 'Workshop',
      title: tool.label,
      getHint: () => `#workshop/${tool.slug}`,
      keywords: [...tool.keywords, tool.id, tool.slug, 'workshop', 'tool'],
      run: () => {
        closeProjectDrawer();
        openWorkshopTool(tool.slug);
      },
    });
  }

  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-project-trigger]'));
  for (const trigger of triggers) {
    const projectId = trigger.dataset.projectTrigger;
    const title = trigger.dataset.title ?? '';
    if (!projectId || !title) continue;
    const itemEl = trigger.closest<HTMLElement>('[data-archive-item]');
    const categories = (itemEl?.dataset.categories ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const stack = parseJsonStringArray(trigger.dataset.stack);
    const domain = trigger.dataset.domain ?? '';
    const year = trigger.dataset.year ?? '';
    const tagline = trigger.dataset.tagline ?? trigger.dataset.summary ?? '';

    commands.push({
      id: `proj-${projectId}`,
      group: 'Projects',
      title,
      subtitle: tagline,
      getHint: () => year,
      keywords: [...stack, ...categories, domain, projectId, 'project', 'archive', 'dossier'],
      run: () => {
        if (isWorkshopOpen()) {
          closeWorkshop({ restoreFocus: false });
          window.setTimeout(() => {
            openProjectById(projectId);
          }, 90);
        } else {
          openProjectById(projectId);
        }
      },
    });
  }

  commands.push(
    {
      id: 'nav-portfolio',
      group: 'Navigation',
      title: 'Portfolio',
      subtitle: 'Return to main portfolio overview',
      getHint: () => '#top',
      keywords: ['home', 'top', 'portfolio', 'main', 'back'],
      run: () => {
        closeProjectDrawer();
        if (isWorkshopOpen()) {
          closeWorkshop({ restoreFocus: false });
        }
        const topEl = document.getElementById('top');
        if (topEl) {
          topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      },
    },
    {
      id: 'nav-workshop',
      group: 'Navigation',
      title: 'Workshop',
      subtitle: 'Open offline local-first utility bench',
      getHint: () => '#workshop',
      keywords: ['workshop', 'tools', 'lab', 'bench', 'offline'],
      run: () => {
        closeProjectDrawer();
        openWorkshop();
      },
    },
    {
      id: 'nav-graticule',
      group: 'Navigation',
      title: 'Toggle Magnetic Graticule',
      subtitle: 'Enable or disable interactive background grid',
      getHint: () => (isGraticuleEnabled() ? 'ON' : 'OFF'),
      keywords: ['graticule', 'grid', 'background', 'canvas', 'toggle', 'motion', 'magnetic'],
      run: () => {
        toggleGraticule();
      },
    }
  );

  return commands;
}

export function initCommandPalette(): void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-cmd-palette]');
  const input = document.querySelector<HTMLInputElement>('[data-cmd-input]');
  const list = document.querySelector<HTMLUListElement>('[data-cmd-list]');
  const emptyEl = document.querySelector<HTMLElement>('[data-cmd-empty]');
  const closeBtn = document.querySelector<HTMLButtonElement>('[data-cmd-close]');
  const openTriggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cmd-open]'));

  if (!dialog || !input || !list || !emptyEl) return;

  const commands = buildCommands();
  let visibleItems: CommandItem[] = [];
  let activeIndex = 0;

  const setActiveIndex = (nextIdx: number, scroll = true) => {
    if (visibleItems.length === 0) {
      activeIndex = 0;
      input.removeAttribute('aria-activedescendant');
      return;
    }

    const clamped = (nextIdx + visibleItems.length) % visibleItems.length;
    activeIndex = clamped;

    const options = list.querySelectorAll<HTMLLIElement>('[role="option"]');
    options.forEach((opt, i) => {
      const selected = i === clamped;
      opt.setAttribute('aria-selected', selected ? 'true' : 'false');
      opt.dataset.active = selected ? 'true' : 'false';
      if (selected) {
        input.setAttribute('aria-activedescendant', opt.id);
        if (scroll) opt.scrollIntoView({ block: 'nearest' });
      }
    });
  };

  const executeItem = (item: CommandItem | undefined) => {
    if (!item) return;
    dialog.close();
    item.run();
  };

  const renderList = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      visibleItems = [...commands];
    } else {
      visibleItems = commands
        .map((item) => ({ item, score: fuzzyScore(trimmed, item) }))
        .filter((entry) => entry.score >= 0)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.item);
    }

    const frag = document.createDocumentFragment();
    if (visibleItems.length === 0) {
      list.replaceChildren(frag);
      emptyEl.hidden = false;
      input.removeAttribute('aria-activedescendant');
      return;
    }

    emptyEl.hidden = true;
    activeIndex = 0;

    let optionIdx = 0;
    const appendOption = (item: CommandItem) => {
      const li = document.createElement('li');
      li.className = 'cmd-option';
      li.id = `cmd-opt-${item.id}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', optionIdx === 0 ? 'true' : 'false');
      li.dataset.active = optionIdx === 0 ? 'true' : 'false';
      li.dataset.index = String(optionIdx);

      const left = document.createElement('span');
      left.className = 'cmd-option-main';

      const title = document.createElement('span');
      title.className = 'cmd-option-title';
      title.textContent = item.title;
      left.appendChild(title);

      if (trimmed) {
        const groupBadge = document.createElement('span');
        groupBadge.className = 'cmd-option-group';
        groupBadge.textContent = item.group;
        left.appendChild(groupBadge);
      }

      const hint = document.createElement('span');
      hint.className = 'cmd-option-hint';
      const hintText = item.getHint();
      hint.textContent = hintText;
      if (hintText === 'ON') hint.dataset.state = 'on';
      if (hintText === 'OFF') hint.dataset.state = 'off';

      li.append(left, hint);

      const idxCopy = optionIdx;
      li.addEventListener('pointerenter', () => setActiveIndex(idxCopy, false));
      li.addEventListener('click', () => executeItem(visibleItems[idxCopy]));

      frag.appendChild(li);
      optionIdx++;
    };

    if (!trimmed) {
      for (const group of GROUP_ORDER) {
        const groupItems = visibleItems.filter((item) => item.group === group);
        if (groupItems.length === 0) continue;

        const heading = document.createElement('li');
        heading.className = 'cmd-group-label';
        heading.setAttribute('role', 'presentation');
        heading.textContent = group;
        frag.appendChild(heading);

        for (const item of groupItems) {
          appendOption(item);
        }
      }
    } else {
      for (const item of visibleItems) {
        appendOption(item);
      }
    }

    list.replaceChildren(frag);
    setActiveIndex(0, false);
  };

  const openPalette = () => {
    dialog.removeAttribute('data-closing');
    input.value = '';
    renderList('');
    dialog.showModal();
    input.focus({ preventScroll: true });
    list.scrollTop = 0;
  };

  const togglePalette = () => {
    if (dialog.open && !dialog.hasAttribute('data-closing')) {
      void closeTopLayer(dialog);
    } else if (!dialog.open) {
      openPalette();
    }
  };

  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      togglePalette();
    }
  });

  input.addEventListener('input', () => {
    renderList(input.value);
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex(activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(activeIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeItem(visibleItems[activeIndex]);
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      void closeTopLayer(dialog);
    });
  }

  for (const trigger of openTriggers) {
    trigger.addEventListener('click', () => {
      openPalette();
    });
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void closeTopLayer(dialog);
  });

  dialog.addEventListener('close', () => {
    dialog.removeAttribute('data-closing');
    dialog.returnValue = '';
  });

  // Progressive-enhancement light-dismiss for browsers without <dialog closedby="any">
  const outsideDialog = (event: PointerEvent) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };

  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (event) => {
    pressedOutside = outsideDialog(event);
  });
  dialog.addEventListener('pointerup', (event) => {
    if (pressedOutside && outsideDialog(event)) {
      if (!('closedBy' in HTMLDialogElement.prototype) || !supportsTopLayerExit()) {
        void closeTopLayer(dialog);
      }
    }
    pressedOutside = false;
  });
}
