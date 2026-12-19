import { initHeroGraticule } from './hero-graticule';
import { initPortfolioReticle } from './portfolio-reticle';

export type PortfolioBgMode = 'graticule' | 'reticle';

export const PORTFOLIO_BG_MODE: PortfolioBgMode = 'reticle';

export function initPortfolioBg(): void {
  if (PORTFOLIO_BG_MODE === 'graticule') {
    initHeroGraticule();
    return;
  }
  initPortfolioReticle();
}
