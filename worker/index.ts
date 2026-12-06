// Redirect Worker. Invoked ONLY for the paths listed in wrangler.jsonc `assets.run_worker_first`
// ("/", "/index.php", and the WordPress URLs answered with 410). Everything else is served by static assets.
import data from './data.json';

interface Env { ASSETS: Fetcher; NOINDEX?: string }

const slugs = new Set<string>(data.slugs);
const ids = data.ids as Record<string, string>;
const cats = data.cats as Record<string, string>;
const catByNorm = data.catByNorm as Record<string, string>;
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byDate = new Map<string, string[]>();
for (const s of slugs) { const m = s.match(/^(\d{4}-\d\d-\d\d)-(.*)$/); if (m) (byDate.get(m[1]) ?? byDate.set(m[1], []).get(m[1])!).push(m[2]); }

// Old Dotclear URL: YYYY/MM/DD/<id>-<title> (optionally prefixed with "post/") -> WordPress slug YYYY-MM-DD-<id>-<title>
export function dotclear(q: string): string | null {
	const m = q.match(/^(?:post\/)?(\d{4})\/(\d\d)\/(\d\d)\/(.+?)\/?$/); if (!m) return null;
	const date = `${m[1]}-${m[2]}-${m[3]}`; const exact = `${date}-${norm(m[4])}`; if (slugs.has(exact)) return exact;
	const r = norm(m[4]).replace(/^\d+-/, ''); const c = (byDate.get(date) ?? []).filter((x) => norm(x).replace(/^\d+-/, '') === r);
	return c.length === 1 ? `${date}-${c[0]}` : null;
}

const redirect = (request: Request, target: string) => Response.redirect(new URL(target, request.url).toString(), 301);

export function legacy(url: URL): string | null | 'gone404' {
	const sp = url.searchParams; const raw = url.search.slice(1);
	if (!raw) return url.pathname === '/index.php' ? '/' : null;
	if (sp.has('feed')) return '/rss.xml';
	if (sp.has('s')) return `/search/?q=${encodeURIComponent(sp.get('s') ?? '')}`;
	if (sp.has('p')) { const s = ids[sp.get('p') ?? '']; return s ? `/${s}/` : 'gone404'; }
	if (sp.has('page_id') || sp.has('attachment_id')) return '/';
	if (sp.has('cat')) { const s = cats[sp.get('cat') ?? '']; return s ? `/category/${s}/` : '/'; }
	if (sp.has('tag')) { const c = catByNorm[norm(sp.get('tag') ?? '')]; return c ? `/category/${c}/` : '/'; }
	if (sp.has('m')) return '/';
	if (sp.has('author')) return '/author/aurel/';
	if (!raw.includes('=')) { // Dotclear-style bare query
		let q = raw; try { q = decodeURIComponent(raw); } catch { /* keep raw */ }
		if (/^feed\/(atom|rss2?|rdf)\/?$/i.test(q)) return '/rss.xml';
		const s = dotclear(q); if (s) return `/${s}/`;
		// keyword queries (?tag/DRM, ?Dadvsi) -> the category with the same name, else the home page
		const c = catByNorm[norm(q.replace(/^(tag|category)\//i, ''))]; if (c) return `/category/${c}/`;
	}
	return null; // anything else (?replytocom=…, junk) is served as the home page, like WordPress did
}

async function gone(request: Request, env: Env, status: number): Promise<Response> {
	const page = await env.ASSETS.fetch(new URL('/404.html', request.url));
	return new Response(status === 410 ? 'Gone' : page.body, { status, headers: { 'content-type': status === 410 ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8' } });
}

async function handle(request: Request, env: Env): Promise<Response> {
	const url = new URL(request.url); const p = url.pathname;
	if (p === '/wp-login.php' || p === '/xmlrpc.php' || p.startsWith('/wp-admin')) return gone(request, env, 410);
	if (p === '/' || p === '/index.php') {
		const t = legacy(url);
		if (t === 'gone404') return gone(request, env, 404);
		if (t) return redirect(request, t);
		if (p === '/index.php') return redirect(request, '/');
	}
	return env.ASSETS.fetch(request);
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const res = await handle(request, env);
		if (env.NOINDEX !== '1') return res;
		const out = new Response(res.body, res); out.headers.set('X-Robots-Tag', 'noindex'); return out; // staging only
	},
};
