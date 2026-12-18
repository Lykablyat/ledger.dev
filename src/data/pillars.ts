export interface Pillar {
  id: string;
  title: string;
  description: string;
  stack: string[];
  schematic: 'pillar-systems' | 'pillar-security' | 'pillar-geometry' | 'pillar-embedded';
}

export const PILLARS: Pillar[] = [
  {
    id: 'pillar-systems',
    title: 'Systems & Native UI',
    description:
      'Immediate-mode desktop tooling and concurrent state machines in Rust and raw C—sub-10MB native binaries with zero runtime overhead.',
    stack: ['Rust', 'egui', 'tokio', 'rusqlite', 'ANSI C'],
    schematic: 'pillar-systems',
  },
  {
    id: 'pillar-security',
    title: 'Offensive Security & P2P',
    description:
      'Zero-knowledge local-first encryption, serverless Wi-Fi peer discovery, and white-hat protocol auditing with no central relays.',
    stack: ['Zero-Knowledge', 'Local Wi-Fi P2P', 'AEAD', 'White-Hat'],
    schematic: 'pillar-security',
  },
  {
    id: 'pillar-geometry',
    title: '3D Geometry & Offline Inference',
    description:
      'Air-gapped CAD/BIM structural inspection combining deterministic geometric checks with fast local Decision Tree inference.',
    stack: ['CAD/BIM', 'Decision Trees', 'Rust Geometry', 'Offline ML'],
    schematic: 'pillar-geometry',
  },
  {
    id: 'pillar-embedded',
    title: 'Embedded & Robotics Lab',
    description:
      'Bare-metal STM32 microcontroller bring-up, fixed-point filtering over noisy sensor telemetry, and physical hardware prototypes.',
    stack: ['STM32', 'Embedded C', 'Rust', 'SPI', 'I2C', 'UART'],
    schematic: 'pillar-embedded',
  },
];
