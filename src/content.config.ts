import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { RESERVED_SLUGS } from './consts';

// ISO 8601 with an explicit offset. YAML dates must be QUOTED strings: an unquoted timestamp
// without offset is parsed as UTC, which would silently shift posts by 1-2 hours.
const isoDate = z
	.string()
	.regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/, 'date must be a quoted ISO 8601 string with an offset')
	.transform((s) => new Date(s));

const blog = defineCollection({
	loader: glob({
		base: process.env.CONTENT_DIR ?? './src/content/blog',
		pattern: '**/*.{md,mdx}',
		// Predictable ids: the slug. Never derive URLs from the file name.
		generateId: ({ data }) => String(data.slug),
	}),
	schema: ({ image }) =>
		z
			.object({
				title: z.string().min(1),
				description: z.string().min(1).max(160),
				pubDate: isoDate,
				updatedDate: isoDate.optional(),
				slug: z
					.string()
					.regex(/^[a-z0-9][a-z0-9._%-]*$/, 'invalid slug')
					.refine((s) => !RESERVED_SLUGS.includes(s), 'reserved slug'),
				tags: z.array(z.string()).default([]),
				categories: z.array(z.string()).default([]),
				author: z.string().min(1),
				heroImage: image().optional(),
				heroAlt: z.string().optional(),
				draft: z.boolean(),
				wpId: z.number().int().positive().optional(),
				legacyUrl: z.string().url().optional(),
				seoTitle: z.string().optional(),
			})
			.strict()
			.superRefine((d, ctx) => {
				if (d.heroImage && !d.heroAlt) ctx.addIssue({ code: 'custom', message: 'heroAlt is required with heroImage', path: ['heroAlt'] });
				if (d.wpId && !d.legacyUrl) ctx.addIssue({ code: 'custom', message: 'legacyUrl is required with wpId', path: ['legacyUrl'] });
			}),
});

export const collections = { blog };
