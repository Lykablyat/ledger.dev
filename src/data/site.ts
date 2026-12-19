export interface SiteConfig {
  name: string;
  callsign: string;
  role: string;
  bio: string;
  labStatus: string;
  githubUrl: string;
  githubHandle: string;
  email: string;
  emailHref: string;
  location: string;
  siteUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageAlt: string;
}

export const SITE: SiteConfig = {
  name: 'Emre Düzcan',
  callsign: 'Ledger',
  role: 'Software & Systems Engineer',
  bio: 'Building deterministic native software, zero-knowledge peer-to-peer protocols, offline 3D geometry tools, and microcontroller telemetry systems from first principles.',
  labStatus: 'Currently in the Lab — STM32 telemetry loop, DMA ring buffers & embedded hardware testbench.',
  githubUrl: 'https://github.com/Lykablyat',
  githubHandle: 'github.com/Lykablyat',
  email: 'emreduzcan@gmail.com',
  emailHref: 'mailto:emreduzcan@gmail.com',
  location: 'Kırklareli, TR',
  siteUrl: 'https://lykablyat.github.io',
  ogTitle: 'Emre Düzcan / Ledger — Portfolio & Offline Workshop',
  ogDescription:
    'Personal portfolio & offline Workshop of Emre Düzcan (Ledger): Rust native systems, zero-knowledge P2P, 3D geometry tooling, and local-first utilities.',
  ogImage: '/og-card.png',
  ogImageAlt: 'Emre Düzcan / Ledger — Portfolio & Offline Workshop',
};
