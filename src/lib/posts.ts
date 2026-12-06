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
