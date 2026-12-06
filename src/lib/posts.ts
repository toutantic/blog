import { globSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { PER_PAGE } from '../consts';
import categoryNames from '../data/categories.json';
import authors from '../data/authors.json';

export type Post = CollectionEntry<'blog'>;
export const postUrl = (p: Post) => `/${p.data.slug}/`;

// Published posts, newest first. Fails the build if two files share a slug (the loader would
// silently overwrite one) or if an entry is missing.
export async function getPosts(): Promise<Post[]> {
	const base = process.env.CONTENT_DIR ?? './src/content/blog';
	const onDisk = globSync('**/*.{md,mdx}', { cwd: base }).length;
	const all = await getCollection('blog');
	if (all.length !== onDisk) throw new Error(`Duplicate slug or unloaded post: ${onDisk} files on disk, ${all.length} entries loaded`);
	return all.filter((p) => !p.data.draft).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const pageCount = (n: number) => Math.max(1, Math.ceil(n / PER_PAGE));
export const slicePage = <T,>(items: T[], page: number) => items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
// Page numbers 2..N only: page 1 lives at the section root (WordPress has no /page/1/).
export const extraPages = (n: number) => Array.from({ length: pageCount(n) - 1 }, (_, i) => i + 2);
export const categoryName = (slug: string) => (categoryNames as Record<string, string>)[slug] ?? slug;
export const authorName = (slug: string) => (authors as Record<string, { name: string }>)[slug]?.name ?? slug;
export const inCategory = (posts: Post[], c: string) => posts.filter((p) => p.data.categories.includes(c));
export const allCategories = (posts: Post[]) => [...new Set(posts.flatMap((p) => p.data.categories))].sort();
export const allAuthors = (posts: Post[]) => [...new Set(posts.map((p) => p.data.author))].sort();
export const byAuthor = (posts: Post[], a: string) => posts.filter((p) => p.data.author === a);

// Related posts, computed at build time. The blog has no tags, so we use categories, ignoring the two catch-alls
// (`blog`, `uncategorized`) and weighting rare categories higher; ties and posts with no specific category fall back to nearest in time.
const GENERIC = new Set(['blog', 'uncategorized']);
export function relatedPosts(all: Post[], post: Post, n = 3): Post[] {
	const freq = new Map<string, number>(); for (const p of all) for (const c of p.data.categories) freq.set(c, (freq.get(c) ?? 0) + 1);
	const mine = post.data.categories.filter((c) => !GENERIC.has(c));
	const t = post.data.pubDate.valueOf();
	return all.filter((p) => p.data.slug !== post.data.slug)
		.map((p) => ({ p, score: mine.reduce((s, c) => s + (p.data.categories.includes(c) ? 1 / Math.log(2 + (freq.get(c) ?? 1)) : 0), 0), dt: Math.abs(p.data.pubDate.valueOf() - t) }))
		.sort((a, b) => b.score - a.score || a.dt - b.dt).slice(0, n).map((x) => x.p);
}

// Monthly archives (WordPress /YYYY/MM/). The month is the Paris-local one, like WordPress and FormattedDate.
const monthFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: 'Europe/Paris' });
export const monthOf = (p: Post) => monthFmt.format(p.data.pubDate).slice(0, 7); // 'YYYY-MM'
export const inMonth = (posts: Post[], ym: string) => posts.filter((p) => monthOf(p) === ym);
export const allMonths = (posts: Post[]) => [...new Set(posts.map(monthOf))].sort().reverse(); // newest first
export const monthUrl = (ym: string) => `/${ym.replace('-', '/')}/`;
export const monthLabel = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', timeZone: 'UTC' });
