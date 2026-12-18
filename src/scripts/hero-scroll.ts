function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function initHeroScroll(): void {
  if (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('(animation-timeline: view()) and (animation-range: entry)')
  ) {
    return;
  }

  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const content = document.querySelector<HTMLElement>('[data-hero-content]');
  const cue = document.querySelector<HTMLElement>('[data-hero-cue]');

  if (!hero || !content) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = 0;

  const resetStyles = () => {
    content.style.opacity = '';
    content.style.transform = '';
    if (cue) {
      cue.style.opacity = '';
      cue.style.transform = '';
    }
  };

  const update = () => {
    rafId = 0;
    if (reducedMotionQuery.matches) {
      resetStyles();
      return;
    }

    const rect = hero.getBoundingClientRect();
    const exitProgress = clamp(-rect.top / Math.max(1, rect.height), 0, 1);

    const contentProgress = clamp(exitProgress / 0.75, 0, 1);
    content.style.opacity = (1 - contentProgress).toFixed(3);
    content.style.transform = `translate3d(0, ${(-40 * contentProgress).toFixed(1)}px, 0)`;

    if (cue) {
      const cueProgress = clamp(exitProgress / 0.25, 0, 1);
      cue.style.opacity = (1 - cueProgress).toFixed(3);
      cue.style.transform = `translate3d(0, ${(-10 * cueProgress).toFixed(1)}px, 0)`;
    }
  };

  const scheduleUpdate = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(update);
    }
  };

  update();
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  reducedMotionQuery.addEventListener('change', scheduleUpdate);
}
