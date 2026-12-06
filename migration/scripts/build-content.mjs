// Usage: node build-content.mjs <wxr> <converter-out-dir> <site-content-dir> <wp-root> <report-dir> [--only=slug1,slug2]
// Maps converter Markdown + WXR metadata to the §7 front-matter contract, resolves local media (copy, not download).
import fs from 'node:fs'; import path from 'node:path';
const [wxr, conv, outDir, wpRoot, repDir] = process.argv.slice(2);
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const BASE = 'https://blog.toutantic.net';
const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', eacute: 'é', egrave: 'è', agrave: 'à' };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => ent[n] ?? m);
const tag = (it, t) => { const m = it.match(new RegExp(`<${t}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))</${t}>`)); return m ? (m[1] ?? decode(m[2] ?? '')) : ''; };
// Stored dates are Paris local time stored as "GMT" (gmt_offset=0 on this blog). Attach the real offset.
const parisIso = (s) => { const z = Temporal.PlainDateTime.from(s.replace(' ', 'T')).toZonedDateTime('Europe/Paris', { disambiguation: 'compatible' }); return z.toString({ timeZoneName: 'never', smallestUnit: 'second' }); };
const Q = JSON.stringify;
const items = fs.readFileSync(wxr, 'utf8').split('<item>').slice(1);
const roots = ['images', 'public'].map((d) => path.join(wpRoot, d));
const report = { posts: 0, descGenerated: 0, descExcerpt: 0, imgOk: [], imgMissing: [], imgExternal: 0, shortlinks: 0, wiki: [], warnings: [] };
const findLocal = (url) => { // url like /images/a.png, /blog/images/a.png, /public/2008/a.png, https://blog.toutantic.net/images/..
	let p = decodeURIComponent(url.replace(/^https?:\/\/blog\.toutantic\.net/, '').split(/[?#]/)[0]).trim();
	const rels = [p, p.replace(/^\/blog\/images\//, '/images/')];
	for (const r of rels) for (const base of [wpRoot]) { const f = path.join(base, r); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; }
	// thumbnails -> original: foo.TN__.png ; /dir/.foo_m.jpg (any ext)
	for (const r of rels) {
		const d = path.dirname(r), b = path.basename(r);
		let m = b.match(/^(.*)\.TN__(\.\w+)$/); if (m) { const f = path.join(wpRoot, d, m[1] + m[2]); if (fs.existsSync(f)) return f; }
		m = b.match(/^\.(.*)_(?:m|s|t|sq)\.\w+$/);
		if (m) { const dir = path.join(wpRoot, d); if (fs.existsSync(dir)) { const hit = fs.readdirSync(dir).find((x) => x.replace(/\.\w+$/, '') === m[1]); if (hit) return path.join(dir, hit); } }
	}
	return null;
};
const isLocal = (u) => u.startsWith('/') && !u.startsWith('//') || /^https?:\/\/blog\.toutantic\.net\//.test(u);
const plain = (md) => decode(md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`>#\\]/g, '').replace(/\s+/g, ' ').trim());
const clip = (s) => { if (s.length <= 160) return s; const c = s.slice(0, 157); return c.slice(0, c.lastIndexOf(' ') > 80 ? c.lastIndexOf(' ') : 157).replace(/[\s,;:.]+$/, '') + '…'; };
fs.mkdirSync(outDir, { recursive: true });
for (const it of items) {
	const slug = tag(it, 'wp:post_name'); if (only.length && !only.includes(slug)) continue;
	const f = path.join(conv, 'posts', slug, 'index.md'); if (!fs.existsSync(f)) { report.warnings.push(`no converter output: ${slug}`); continue; }
	if (tag(it, 'wp:status') !== 'publish') continue;
	let body = fs.readFileSync(f, 'utf8').replace(/^---\n[\s\S]*?\n---\n+/, '');
	const dir = path.join(outDir, slug); fs.mkdirSync(dir, { recursive: true });
	// --- media: [![alt](thumb)](big) and ![alt](src)
	const copied = new Map();
	const place = (url) => { const src = findLocal(url); if (!src) return null; if (!copied.has(src)) { let n = path.basename(src).replace(/^\./, ''); n = n.replace(/\s+/g, '-'); fs.copyFileSync(src, path.join(dir, n)); copied.set(src, n); } return './' + copied.get(src); };
	body = body.replace(/\[!\[([^\]]*)\]\(\s*<?([^)\s>"]+)>?(?:\s+"[^"]*")?\s*\)\]\(\s*<?([^)\s>"]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, img, href) => {
		if (!isLocal(img)) { report.imgExternal++; return m; }
		const a = findLocal(img), b = isLocal(href) ? findLocal(href) : null;
		const p = place(img); if (!p) { report.imgMissing.push(`${slug}: ${img}`); return ''; }
		report.imgOk.push(`${slug}: ${img}`);
		if (b && a) { if (b !== a) { place(href); } return `![${alt}](${p})`; } // link to original of the same image: keep only the image
		return `[![${alt}](${p})](${href})`;
	});
	body = body.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>"]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, img) => {
		if (!isLocal(img)) { report.imgExternal++; return m; }
		const p = place(img); if (!p) { report.imgMissing.push(`${slug}: ${img}`); return ''; }
		report.imgOk.push(`${slug}: ${img}`); return `![${alt}](${p})`;
	});
	body = body.replace(/<img\b[^>]*>/gi, (m) => { const u = (m.match(/src="([^"]+)"/) || [])[1]; if (!u || !isLocal(u)) return m; const p = place(u); if (!p) { report.imgMissing.push(`${slug}: ${u}`); return ''; } report.imgOk.push(`${slug}: ${u}`); const alt = (m.match(/alt="([^"]*)"/) || [])[1] || ''; return `![${alt}](${p})`; });
	body = body.replace(/\n{3,}/g, '\n\n').trim() + '\n';
	// --- front matter
	const title = decode(tag(it, 'title')).trim();
	const excerpt = plain(tag(it, 'excerpt:encoded'));
	let desc = excerpt, gen = false;
	if (!desc) { gen = true; const para = body.split(/\n\s*\n/).map(plain).find((x) => x.length > 20 || x.length > 0); desc = para || title; }
	desc = clip(desc); report[gen ? 'descGenerated' : 'descExcerpt']++;
	const pub = tag(it, 'wp:post_date'), mod = tag(it, 'wp:post_modified');
	if (pub.startsWith('0000')) { report.warnings.push(`unpublished date: ${slug}`); continue; }
	const cats = [...it.matchAll(/<category domain="category" nicename="([^"]+)">/g)].map((m) => m[1]);
	const fm = ['---', `title: ${Q(title)}`, `description: ${Q(desc)}`, `pubDate: ${Q(parisIso(pub))}`];
	if (mod && mod !== pub && !mod.startsWith('0000')) fm.push(`updatedDate: ${Q(parisIso(mod))}`);
	fm.push(`slug: ${Q(slug)}`);
	if (cats.length) fm.push(`categories: ${Q(cats)}`);
	fm.push(`author: "aurel"`, `draft: false`, `wpId: ${tag(it, 'wp:post_id')}`, `legacyUrl: ${Q(`${BASE}/${slug}/`)}`, '---', '');
	fs.writeFileSync(path.join(dir, 'index.md'), fm.join('\n') + '\n' + body);
	report.posts++;
	if (!/<p>/.test(tag(it, 'content:encoded')) && /\|(https?:|ttp:|\/)[^\]]*\\?\]/.test(body)) report.wiki.push(slug);
}
fs.mkdirSync(repDir, { recursive: true });
fs.writeFileSync(path.join(repDir, 'build-content.json'), JSON.stringify(report, null, 1));
console.log({ posts: report.posts, descGenerated: report.descGenerated, descExcerpt: report.descExcerpt, imgOk: report.imgOk.length, imgMissing: report.imgMissing.length, imgExternal: report.imgExternal, wikiSyntax: report.wiki.length, warnings: report.warnings.length });
