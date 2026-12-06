import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';

const md = new MarkdownIt({ html: true, linkify: false });
const IMG = import.meta.glob('/src/content/blog/**/*.{png,jpg,jpeg,gif}', { eager: true }) as Record<string, { default: { src: string } }>;

// Render a post body to absolute-URL, sanitised HTML for the RSS feed.
export function renderForFeed(body: string, slug: string, site: string): string {
	const html = md.render(body);
	const abs = (u: string) => {
		if (u.startsWith('./')) { const hit = IMG[`/src/content/blog/${slug}/${u.slice(2)}`]; return hit ? new URL(hit.default.src, site).href : ''; }
		return u.startsWith('/') && !u.startsWith('//') ? new URL(u, site).href : u;
	};
	return sanitizeHtml(html, {
		allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'iframe', 'center', 'font'],
		allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, img: ['src', 'alt', 'title', 'width', 'height'], iframe: ['src', 'width', 'height', 'frameborder', 'allowfullscreen'], a: ['href', 'name', 'title', 'hreflang'] },
		allowedIframeHostnames: ['www.youtube-nocookie.com', 'www.dailymotion.com'],
		transformTags: {
			a: (tag, attribs) => ({ tagName: tag, attribs: attribs.href ? { ...attribs, href: abs(attribs.href) } : attribs }),
			img: (tag, attribs) => ({ tagName: tag, attribs: { ...attribs, src: abs(attribs.src ?? '') } }),
		},
	});
}
