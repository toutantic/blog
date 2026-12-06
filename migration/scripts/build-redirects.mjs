// Usage: node build-redirects.mjs <private-inventory-dir> <site-dir>
// Generates migration/url-map.csv, public/_redirects and worker/data.json from the WP URL inventory.
import fs from 'node:fs'; import path from 'node:path';
const [inv, site] = process.argv.slice(2);
const read = (f) => fs.readFileSync(path.join(inv, f), 'utf8').split('\n').filter(Boolean);
const perm = read('permalinks.tsv').slice(1).map((l) => l.split('\t')); // wpId slug permalink date mod cats
const cats = JSON.parse(fs.readFileSync(path.join(inv, 'cat-ids.json'), 'utf8'));
const urls = read('urls-from-db.txt');
const map = []; const add = (o, n, s) => map.push([o, n, s]);
const years = [...new Set(perm.map((p) => p[3].slice(0, 4)))].sort();
const months = new Set(perm.map((p) => p[3].slice(0, 7).replace('-', '/'))); // months with posts: real archive pages
const slugSet = new Set(perm.map((p) => p[1]));
const names = JSON.parse(fs.readFileSync(path.join(site, 'src/data/categories.json'), 'utf8')); // slug -> display name
const normN = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const catByNorm = {}; for (const [slug, name] of Object.entries(names)) { catByNorm[normN(slug)] = slug; catByNorm[normN(name)] = slug; }
const emptyCats = Object.keys(names).filter((c) => !urls.includes(`/category/${c}/`));
for (const u of urls) {
	let m;
	if (u === '/feed/' || u === '/comments/feed/') add(u, '/rss.xml', 301);
	else if ((m = u.match(/^\/(category|author)\/[^/]+\/feed\/$/))) add(u, '/rss.xml', 301);
	else if ((m = u.match(/^\/([^/]+)\/feed\/$/))) add(u, `/${m[1]}/`, 301);            // per-post comment feed -> post
	else if (/^\/\d{4}\/\d\d\/$/.test(u) && months.has(u.slice(1, 8))) add(u, u, 200);   // monthly archives: built
	else if (/^\/\d{4}(\/\d\d)?\/$/.test(u)) add(u, '/', 301);                            // other date archives -> home
	else add(u, u, 200);
}
// legacy / technical URLs
for (const [o, n, s] of [['/rss.php', '/rss.xml', 301], ['/feed', '/rss.xml', 301], ['/comments/feed', '/rss.xml', 301], ['/sitemap.xml', '/sitemap-index.xml', 301], ['/wp-sitemap.xml', '/sitemap-index.xml', 301],
	['/wp-sitemap-posts-post-1.xml', '/sitemap-index.xml', 301], ['/wp-sitemap-posts-page-1.xml', '/sitemap-index.xml', 301], ['/wp-sitemap-taxonomies-category-1.xml', '/sitemap-index.xml', 301], ['/wp-sitemap-users-1.xml', '/sitemap-index.xml', 301],
	['/index.php', '/', 301], ['/wp-login.php', '', 410], ['/xmlrpc.php', '', 410], ['/wp-admin/', '', 410], ['/wp-admin/admin-ajax.php', '', 410],
	['/author/aurel/', '/author/aurel/', 200]]) if (!map.some((r) => r[0] === o)) add(o, n, s);
// query-string families (handled by the Worker)
for (const [id, slug] of perm.map((p) => [p[0], p[1]])) {
	add(`/?p=${id}`, `/${slug}/`, 301);
	const m = slug.match(/^(\d{4})-(\d\d)-(\d\d)-(.*)$/); if (m) { add(`/?${m[1]}%2F${m[2]}%2F${m[3]}%2F${m[4]}`, `/${slug}/`, 301); add(`/index.php?post/${m[1]}/${m[2]}/${m[3]}/${m[4]}`, `/${slug}/`, 301); }
}
for (const [o, n] of [['/?feed=rss2', '/rss.xml'], ['/?feed/atom', '/rss.xml'], ['/index.php?feed/atom', '/rss.xml'], ['/index.php?feed/rss2', '/rss.xml'], ['/?author=1', '/author/aurel/'], ['/?s=drm', '/search/?q=drm'], ['/?m=200705', '/'], ['/?page_id=2', '/']]) add(o, n, 301);
for (const c of emptyCats) add(`/category/${c}/`, '/', 301); // empty categories -> home (decision)
for (const [slug, name] of Object.entries(names)) if (urls.includes(`/category/${slug}/`)) { add(`/?tag/${name}`, `/category/${slug}/`, 301); add(`/?${name}`, `/category/${slug}/`, 301); }
for (const [id, slug] of Object.entries(cats)) if (urls.includes(`/category/${slug}/`)) add(`/?cat=${id}`, `/category/${slug}/`, 301);
fs.writeFileSync(path.join(site, 'migration/url-map.csv'), 'old_url,new_url,status\n' + map.map((r) => r.join(',')).join('\n') + '\n');
// _redirects: static rules first, then placeholder/splat rules. 301 written explicitly.
const R = [];
const st = (a, b, c = 301) => R.push(`${a} ${b} ${c}`);
st('/feed/', '/rss.xml'); st('/feed', '/rss.xml'); st('/comments/feed/', '/rss.xml'); st('/comments/feed', '/rss.xml'); st('/rss.php', '/rss.xml');
st('/sitemap.xml', '/sitemap-index.xml'); for (const f of ['posts-post-1', 'posts-page-1', 'taxonomies-category-1', 'users-1']) st(`/wp-sitemap-${f}.xml`, '/sitemap-index.xml'); st('/wp-sitemap.xml', '/sitemap-index.xml');
for (const y of years) st(`/${y}/`, '/'); // year archives
for (const c of emptyCats) st(`/category/${c}/`, '/');
const dyn = [];
dyn.push('/category/:cat/feed/ /rss.xml 301', '/author/:author/feed/ /rss.xml 301');
dyn.push('/blog/images/* /images/:splat 301');
// Day archives -> their month. (No `/YYYY/*` rule: redirects win over assets and would hide the monthly archive pages.)
for (const m of [...months].sort()) dyn.push(`/${m}/:day/ /${m}/ 301`);
dyn.push('/:slug/feed/ /:slug/ 301');             // per-post comment feeds (after the specific rules above)
fs.writeFileSync(path.join(site, 'public/_redirects'), '# generated by migration/scripts/build-redirects.mjs: do not edit\n' + [...R, ...dyn].join('\n') + '\n');
fs.writeFileSync(path.join(site, 'worker/data.json'), JSON.stringify({ catByNorm, slugs: [...slugSet].sort(), ids: Object.fromEntries(perm.map((p) => [p[0], p[1]])), cats }));
console.log({ urlMapRows: map.length, statuses: map.reduce((a, r) => (a[r[2]] = (a[r[2]] || 0) + 1, a), {}), emptyCats: emptyCats.length, staticRules: R.length, dynamicRules: dyn.length, years: years.length });
