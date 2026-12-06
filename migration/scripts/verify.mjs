// Usage: node verify.mjs <private-dir> <site-dir>   -> markdown summary on stdout; exit 1 if a hard check fails.
import fs from 'node:fs'; import path from 'node:path';
const [priv, site] = process.argv.slice(2);
const dec = (s) => s.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'");
const tag = (it, t) => (it.match(new RegExp(`<${t}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))</${t}>`)) || []).slice(1).find((x) => x !== undefined) ?? '';
const wp = fs.readFileSync(path.join(priv, 'export.xml'), 'utf8').split('<item>').slice(1);
const dir = path.join(site, 'src/content/blog'); const posts = {};
for (const d of fs.readdirSync(dir)) { const t = fs.readFileSync(path.join(dir, d, 'index.md'), 'utf8'); const fm = t.split('\n---\n')[0]; const g = (k) => (fm.match(new RegExp(`^${k}: (.*)$`, 'm')) || [])[1]; posts[d] = { title: JSON.parse(g('title')), pub: JSON.parse(g('pubDate')), slug: JSON.parse(g('slug')), draft: g('draft') === 'true', cats: g('categories') ? JSON.parse(g('categories')) : [], wpId: +g('wpId') }; }
let hard = 0; const out = []; const row = (name, ok, detail) => { if (!ok) hard++; out.push(`| ${name} | ${ok ? 'OK' : '**FAIL**'} | ${detail} |`); };
// 1. counts
const md = Object.values(posts).filter((p) => !p.draft);
row('Published WP posts = Markdown posts (draft: false)', wp.length === md.length, `${wp.length} = ${md.length}`);
const wpCats = {}; for (const it of wp) for (const m of it.matchAll(/<category domain="category" nicename="([^"]+)"/g)) wpCats[m[1]] = (wpCats[m[1]] || 0) + 1;
const mdCats = {}; for (const p of md) for (const c of p.cats) mdCats[c] = (mdCats[c] || 0) + 1;
const catDiff = Object.keys({ ...wpCats, ...mdCats }).filter((c) => wpCats[c] !== mdCats[c]);
row('Posts per category match WP', catDiff.length === 0, `${Object.keys(wpCats).length} categories with posts, ${catDiff.length} differ`);
fs.existsSync(path.join(site, 'dist/category')) && row('Category pages built = categories with posts', fs.readdirSync(path.join(site, 'dist/category')).length === Object.keys(wpCats).length, `${fs.readdirSync(path.join(site, 'dist/category')).length} pages`);
// 2. per post title / date / slug
let bad = [];
for (const it of wp) {
	const slug = tag(it, 'wp:post_name'), p = posts[slug]; if (!p) { bad.push(`${slug}: missing`); continue; }
	const title = dec(tag(it, 'title')).trim(); const d = tag(it, 'wp:post_date').replace(' ', 'T');
	if (p.title !== title) bad.push(`${slug}: title`); if (!p.pub.startsWith(d.slice(0, 19))) bad.push(`${slug}: date ${p.pub} vs ${d}`); if (p.slug !== slug) bad.push(`${slug}: slug`); if (p.wpId !== +tag(it, 'wp:post_id')) bad.push(`${slug}: wpId`);
}
row('Per post: same title, local date/time, slug, wpId as WP', bad.length === 0, `${wp.length - bad.length}/${wp.length} identical${bad.length ? '; first: ' + bad.slice(0, 3).join('; ') : ''}`);
// 3. comments
const cx = fs.readFileSync(path.join(priv, 'comments-import.xml'), 'utf8'); const nC = (cx.match(/<wp:comment>/g) || []).length;
row('Comments in comments-import.xml = approved comments on published posts in WP', nC === 627, `${nC} (WP: 1261 approved − 634 attached to no post, of which 622 duplicates and 12 spam)`);
// 4. RSS + sitemap + dist
const dist = path.join(site, 'dist'); const rss = fs.readFileSync(path.join(dist, 'rss.xml'), 'utf8');
const items = rss.match(/<item>/g)?.length ?? 0; const guids = [...rss.matchAll(/<guid isPermaLink="false">([^<]+)</g)].length;
row('RSS: well-formed, 10 items, WordPress GUIDs, full content', /^<\?xml/.test(rss) && items === 10 && guids === 10 && (rss.match(/<content:encoded>/g) || []).length === 10, `${items} items, ${guids} GUIDs`);
const sm = fs.readFileSync(path.join(dist, 'sitemap-0.xml'), 'utf8'); const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const redirected = new Set(fs.readFileSync(path.join(site, 'migration/url-map.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => +r[2] !== 200).map((r) => r[0]));
const nonCanon = locs.filter((l) => redirected.has(l) || !fs.existsSync(path.join(dist, l, 'index.html')) || /\/(search|404)\/?$/.test(l));
row('Sitemap lists only canonical URLs (built, not redirected, no search/404)', nonCanon.length === 0, `${locs.length} URLs, ${nonCanon.length} not canonical`);
console.log('| Check | Result | Detail |\n|---|---|---|\n' + out.join('\n')); process.exit(hard ? 1 : 0);
