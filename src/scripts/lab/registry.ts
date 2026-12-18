import type { LabSpecimenEntry } from './types';
import { createSignalBench } from './specimens/signal-bench';
import { createFallingSand } from './specimens/falling-sand';
import { createReactionDiffusion } from './specimens/reaction-diffusion';
import { createVerletCloth } from './specimens/verlet-cloth';

/**
 * Single modular registry driving both the Lab workspace and the bottom Wave Dock.
 * Appending a new entry automatically grows the dock layout and hit-testing math.
 */
export const LAB_SPECIMENS: readonly LabSpecimenEntry[] = [
  {
    id: 'signal-bench',
    label: 'Signal Bench',
    subtitle: 'Zero-asset Web Audio FM synthesizer, 28-bin Hann DFT & XY Lissajous monitor.',
    glyphId: 0,
    create: createSignalBench,
  },
  {
    id: 'falling-sand',
    label: 'Falling Sand',
    subtitle: 'Interactive 128×72 cellular automata in matte slate, water & emissive amber lava.',
    glyphId: 1,
    create: createFallingSand,
  },
  {
    id: 'reaction-diffusion',
    label: 'Reaction-Diffusion',
    subtitle: 'Double-buffered 128×64 Gray-Scott PDE with 3D finite-difference Phong lighting.',
    glyphId: 2,
    create: createReactionDiffusion,
  },
  {
    id: 'verlet-cloth',
    label: 'Verlet Silk Cloth',
    subtitle: 'Tearable 20×11 mass-spring mesh with pointer ripples, slicing & strain mapping.',
    glyphId: 3,
    create: createVerletCloth,
  },
];
