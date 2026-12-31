import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) => {
    const base = z.object({
      title: z.string(),
      summary: z.string(),
      legacyDiarySlug: z.string().optional(),
      progress: z.number().min(0).max(100).optional(),
      currentStep: z.string().optional(),
      craft: z.enum(['대바늘', '코바늘', '혼합']),
      category: z.enum(['의류', '소품', '가방', '인형', '기타']),
      pattern: z.string().default('자유 뜨기 / 창작'),
      patternDesigner: z.string().optional(),
      patternUrl: z.url().optional(),
      needle: z.string(),
      gauge: z.string().optional(),
      gaugeBeforeWash: z.string().optional(),
      gaugePattern: z.string().optional(),
      yarnRef: z.string().optional(),
      yarnDetail: z.string(),
      yarnAmountBalls: z.number().min(0).default(0),
      difficulty: z.number().int().min(1).max(5).optional(),
      finishedAt: z.coerce.date().optional(),
      skills: z.array(z.string()).default([]),
      workLog: z
        .array(
          z.object({
            date: z.string(),
            label: z.string().optional(),
            progress: z.number().min(0).max(100).optional(),
            text: z.string(),
            milestone: z.boolean().default(false),
            image: image().optional(),
            imageAlt: z.string().optional(),
          })
        )
        .default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      featured: z.boolean().default(false),
    });
    return z.discriminatedUnion('status', [
      base.extend({
        status: z.literal('planned'),
        plannedAt: z.coerce.date(),
      }),
      base.extend({
        status: z.enum(['wip', 'completed', 'frogged', 'paused']),
        startedAt: z.coerce.date(),
      }),
    ]);
  },
});

const yarns = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/yarns' }),
  schema: z.object({
    name: z.string(),
    brand: z.string(),
    productUrl: z.url().optional(),
    fiber: z.string(),
    weight: z.string().optional(),
    recommendedNeedle: z.string().optional(),
    softness: z.number().int().min(1).max(5).optional(),
    pilling: z.number().int().min(1).max(5).optional(),
    repurchase: z.boolean().optional(),
    colorways: z.array(z.string()).default([]),
    swatchColor: z.string().default('#D9CBB8'),
    summary: z.string(),
    addedAt: z.coerce.date(),
  }),
});

const diary = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/diary' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      summary: z.string().optional(),
      mood: z.string().optional(),
      tags: z.array(z.string()).default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
    }),
});

export const collections = { projects, yarns, diary };
