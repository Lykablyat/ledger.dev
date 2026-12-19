import type { WorkshopToolEntry } from './types';

/**
 * Single modular registry driving both the Workshop bench and the bottom Wave Dock.
 * Every tool is strictly lazy-loaded via dynamic import() only when selected.
 */
export const WORKSHOP_TOOLS: readonly WorkshopToolEntry[] = [
  {
    id: 'markdown-studio',
    slug: 'md',
    label: 'Markdown Studio',
    keywords: ['markdown', 'md', 'editor', 'preview', 'export', 'pdf', 'html'],
    glyphId: 0,
    load: async () => (await import('./tools/markdown-studio')).createMarkdownStudio,
  },
  {
    id: 'pdf-workbench',
    slug: 'pdf',
    label: 'PDF Workbench',
    keywords: ['pdf', 'merge', 'split', 'rotate', 'extract', 'pages'],
    glyphId: 1,
    load: async () => (await import('./tools/pdf-workbench')).createPdfWorkbench,
  },
  {
    id: 'image-exif-bench',
    slug: 'image',
    label: 'Image & EXIF Bench',
    keywords: ['image', 'exif', 'webp', 'png', 'jpeg', 'resize', 'strip', 'metadata'],
    glyphId: 2,
    load: async () => (await import('./tools/image-exif-bench')).createImageExifBench,
  },
  {
    id: 'crypto-bench',
    slug: 'crypto',
    label: 'Crypto & Encoding',
    keywords: ['crypto', 'sha', 'hash', 'hmac', 'base64', 'jwt', 'uuid', 'encoding'],
    glyphId: 3,
    load: async () => (await import('./tools/crypto-bench')).createCryptoBench,
  },
  {
    id: 'hex-inspector',
    slug: 'hex',
    label: 'Binary / Hex Inspector',
    keywords: ['hex', 'binary', 'bytes', 'dump', 'inspector', 'magic', 'file'],
    glyphId: 4,
    load: async () => (await import('./tools/hex-inspector')).createHexInspector,
  },
  {
    id: 'qr-generator',
    slug: 'qr',
    label: 'Offline QR Generator',
    keywords: ['qr', 'barcode', 'wifi', 'vcard', 'svg', 'png'],
    glyphId: 5,
    load: async () => (await import('./tools/qr-generator')).createQrGenerator,
  },
  {
    id: 'converter',
    slug: 'converter',
    label: 'Converter',
    keywords: ['converter', 'convert', 'docx', 'csv', 'json', 'txt', 'pdf'],
    glyphId: 6,
    load: async () => (await import('./tools/universal-converter')).createUniversalConverter,
  },
];
