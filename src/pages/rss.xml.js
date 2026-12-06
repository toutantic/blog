import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { renderForFeed } from '../lib/render';
import { getPosts, postUrl } from '../lib/posts';

// Full-content feed of the 10 latest posts, like WordPress (posts_per_rss=10, rss_use_excerpt=0).
export async function GET(context) {
	const posts = (await getPosts()).slice(0, 10);
	const site = context.site.href;
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		trailingSlash: true,
		customData: '<language>fr-FR</language>',
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			content: renderForFeed(post.body ?? '', post.data.slug, site),
			pubDate: post.data.pubDate,
			link: postUrl(post),
			categories: post.data.categories,
			// Keep the WordPress GUID so existing feed readers do not show every item as new.
			customData: post.data.wpId ? `<guid isPermaLink="false">http://blog.toutantic.net/?p=${post.data.wpId}</guid>` : undefined,
		})),
	});
}
