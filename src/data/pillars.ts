export interface Pillar {
  id: string;
  title: string;
  description: string;
  stack: string[];
  schematic: 'pillar-apps' | 'pillar-security' | 'pillar-ai' | 'pillar-robotics';
  minimal?: boolean;
}

export const PILLARS: Pillar[] = [
  {
    id: 'pillar-apps',
    title: 'App Development',
    description:
      "Native desktop and cross-platform mobile applications engineered for offline reliability: Aegis-Bio (NASA Space Apps 1st Place & Global Nominee, Rust), Spycom (zero-knowledge P2P, Rust + Android NDK), Finance Ledger (offline-first Flutter + GLSL shaders), Open Adisyon (Kotlin Multiplatform POS), and The Scribe's Ledger (native Rust desktop).",
    stack: ['Rust', 'Flutter & GLSL', 'Kotlin Multiplatform', 'Android NDK', 'egui'],
    schematic: 'pillar-apps',
  },
  {
    id: 'pillar-security',
    title: 'Cybersecurity',
    description:
      "White-Hat Cybersecurity Certificate from Ankara University paired with hands-on web application pentesting across OWASP and SQLi labs. Applied in production through practical security engineering—including Spycom's serverless, zero-knowledge local-only key architecture.",
    stack: ['White-Hat Cert (Ankara Univ.)', 'Web App Pentesting', 'OWASP / SQLi Labs', 'Zero-Knowledge Keys'],
    schematic: 'pillar-security',
  },
  {
    id: 'pillar-ai',
    title: 'AI Development',
    description:
      'Summer IT internship at Karayolları Genel Müdürlüğü (KGM) in Ankara evaluating document-parsing engines (Docling & MinerU) for a corporate RAG pipeline. Alongside personal Machine Learning, Expert Systems (ArcView structural rules & Decision Trees, NASA Crew ML), and Local AI (Operation Marvin voice and VLM assistant).',
    stack: ['RAG (Docling · MinerU)', 'Machine Learning', 'Expert Systems', 'Decision Trees', 'Local VLM / GGUF'],
    schematic: 'pillar-ai',
  },
  {
    id: 'pillar-robotics',
    title: 'Hardware & Robotics',
    description: 'Robotics coming soon...',
    stack: [],
    schematic: 'pillar-robotics',
    minimal: true,
  },
];
