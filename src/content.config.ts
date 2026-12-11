import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { defineCollection } from 'astro:content'

const leetcodeSolutionCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/leetcode-solutions' }),
  schema: z.object({
    title: z.string(),
    keywords: z.array(z.string()),
    author: z.string(),
    pubDate: z.string(),
    difficulty: z.string(),
    tags: z.array(z.string()),
    canonicalURL: z.string().optional(),
  }),
})

export const collections = {
  'leetcode-solutions': leetcodeSolutionCollection,
}
