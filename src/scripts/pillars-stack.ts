import { isWorkshopOpen, onWorkshopStateChange } from './workshop-wipe';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function initPillarsStack(): void {
  const stack = document.querySelector<HTMLElement>('[data-pillars-stack]');
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-pillar-card]'));
  if (!stack || cards.length < 2) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrowViewportQuery = window.matchMedia('(max-width: 860px)');
  let rafId = 0;
  let cachedTops: number[] = [];
  let inView = true;

  const measureTops = () => {
    cachedTops = cards.map((card) => parseFloat(getComputedStyle(card).top) || 80);
  };

  const resetCards = () => {
    for (const card of cards) {
      card.style.setProperty('--recede', '0');
    }
  };

  const update = () => {
    rafId = 0;
    if (reducedMotionQuery.matches || narrowViewportQuery.matches) {
      resetCards();
      return;
    }

    if (!inView || isWorkshopOpen()) return;

    // Batch all DOM reads before any style writes to avoid layout thrashing
    const rects = cards.map((card) => card.getBoundingClientRect());
    const values: string[] = new Array(cards.length).fill('0');

    for (let i = 0; i < cards.length - 1; i += 1) {
      const currentRect = rects[i];
      const travel = Math.max(200, currentRect.height * 0.85);
      let totalRecede = 0;

      for (let j = i + 1; j < cards.length; j += 1) {
        const nextTopCss = cachedTops[j] ?? 80;
        const distance = rects[j].top - nextTopCss;
        totalRecede += clamp(1 - distance / travel, 0, 1);
      }

      values[i] = totalRecede.toFixed(3);
    }

    for (let i = 0; i < cards.length; i += 1) {
      cards[i].style.setProperty('--recede', values[i]);
    }
  };

  const scheduleUpdate = () => {
    if (!inView && !reducedMotionQuery.matches && !narrowViewportQuery.matches) return;
    if (!rafId) {
      rafId = requestAnimationFrame(update);
    }
  };

  const handleResize = () => {
    measureTops();
    scheduleUpdate();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inView = entry.isIntersecting;
      if (inView) {
        scheduleUpdate();
      }
    },
    { rootMargin: '240px 0px' }
  );
  observer.observe(stack);

  measureTops();
  update();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', handleResize, { passive: true });
  reducedMotionQuery.addEventListener('change', scheduleUpdate);
  narrowViewportQuery.addEventListener('change', scheduleUpdate);
  onWorkshopStateChange((open) => {
    if (!open) scheduleUpdate();
  });
}
