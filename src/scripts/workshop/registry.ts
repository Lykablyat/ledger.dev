import type { WorkshopToolEntry } from './types';

/**
 * Single modular registry driving both the Workshop bench and the bottom Wave Dock.
 * Every tool is strictly lazy-loaded via dynamic import() only when selected.
 */
export const WORKSHOP_TOOLS: readonly WorkshopToolEntry[] = [
  {
    id: 'markdown-studio',
    label: 'Markdown Studio',
    glyphId: 0,
    load: async () => (await import('./tools/markdown-studio')).createMarkdownStudio,
  },
  {
    id: 'pdf-workbench',
    label: 'PDF Workbench',
    glyphId: 1,
    load: async () => (await import('./tools/pdf-workbench')).createPdfWorkbench,
  },
  {
    id: 'image-exif-bench',
    label: 'Image & EXIF Bench',
    glyphId: 2,
    load: async () => (await import('./tools/image-exif-bench')).createImageExifBench,
  },
  {
    id: 'crypto-bench',
    label: 'Crypto & Encoding',
    glyphId: 3,
    load: async () => (await import('./tools/crypto-bench')).createCryptoBench,
  },
  {
    id: 'hex-inspector',
    label: 'Binary / Hex Inspector',
    glyphId: 4,
    load: async () => (await import('./tools/hex-inspector')).createHexInspector,
  },
  {
    id: 'qr-generator',
    label: 'Offline QR Generator',
    glyphId: 5,
    load: async () => (await import('./tools/qr-generator')).createQrGenerator,
  },
  {
    id: 'converter',
    label: 'Converter',
    glyphId: 6,
    load: async () => (await import('./tools/universal-converter')).createUniversalConverter,
  },
];
