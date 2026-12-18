import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    categories: z.array(z.enum(['Systems', 'Security', 'Mobile', 'Embedded'])),
    domainLabel: z.string(),
    status: z.string(),
    year: z.string(),
    summary: z.string(),
    tagline: z.string(),
    highlight: z.string().optional(),
    stack: z.array(z.string()),
    specs: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
      })
    ),
    schematic: z.enum([
      'aegis-bio',
      'spycom',
      'arcview',
      'finance-ledger',
      'open-adisyon',
      'aetherium-rust-ui',
      'scribes-ledger',
      'operation-marvin',
    ]),
    screenshot: z.string().optional(),
    github: z.url().optional(),
    githubLabel: z.string().optional(),
  }),
});

export const collections = { projects };
