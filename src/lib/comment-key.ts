// The Waline page key ("path") of a post. It is stored in the comments database as the `url` of every comment and must match the
// string the importer stored: Waline's WordPress importer keeps `new URL(<link>).pathname` (origin stripped, query/hash dropped,
// trailing slash KEPT, no lowercasing, no decoding) and the server does no normalisation (exact string match).
// It is derived from front matter, never from Astro.url / window.location, so comments survive any later URL change.
export interface CommentKeyInput { slug: string; legacyUrl?: string }

export function commentKey(post: CommentKeyInput): string {
	// migrated posts: the original WordPress permalink (frozen forever in `legacyUrl`)
	if (post.legacyUrl) return new URL(post.legacyUrl).pathname;
	// new posts: canonical path computed once from the slug, same normalisation (leading and trailing slash)
	return new URL(`/${post.slug}/`, 'https://placeholder.invalid').pathname;
}
