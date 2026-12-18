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
  siteUrl: 'https://Lykablyat.github.io',
  ogTitle: 'Emre Düzcan (Ledger) — Software & Systems Engineer',
  ogDescription:
    'Personal portfolio & project lab of Emre Düzcan ("Ledger"): Rust native systems, raw C tooling, zero-knowledge P2P, offline 3D inspection, and STM32 embedded telemetry.',
  ogImage: '/og-image.svg',
  ogImageAlt: 'Tektronix field manual technical card for Emre Düzcan (Ledger) — Software & Systems Engineer',
};
