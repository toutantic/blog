// Usage: node cleanup.mjs <content-dir> <permalinks.tsv> <out-report-dir>
// Idempotent formatting-only cleanup: rewrites internal links (Dotclear legacy forms, ?p=ID shortlinks, absolute URLs)
// to root-relative paths, escapes pseudo-tags in prose. Never changes wording. Writes link-rewrites.tsv and link-unresolved.tsv.
import fs from 'node:fs'; import path from 'node:path';
const [dir, permalinks, repDir] = process.argv.slice(2);
const rows = fs.readFileSync(permalinks, 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'));
const slugs = new Set(rows.map((r) => r[1])); const byId = new Map(rows.map((r) => [r[0], r[1]]));
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byDate = new Map(); for (const s of slugs) { const m = s.match(/^(\d{4}-\d\d-\d\d)-(.*)$/); if (m) (byDate.get(m[1]) ?? byDate.set(m[1], []).get(m[1])).push(m[2]); }
const dotclear = (y, mo, d, rest) => {
	const date = `${y}-${mo}-${d}`; rest = decodeURIComponent(rest).replace(/\/$/, '');
	const exact = `${date}-${norm(rest)}`; if (slugs.has(exact)) return exact;
	const cands = byDate.get(date) || []; const r = norm(rest).replace(/^\d+-/, '');
	const hit = cands.filter((c) => norm(c).replace(/^\d+-/, '') === r);
	if (hit.length === 1) return `${date}-${hit[0]}`;
	const pre = cands.filter((c) => norm(c).replace(/^\d+-/, '').startsWith(r) || r.startsWith(norm(c).replace(/^\d+-/, '')));
	return pre.length === 1 ? `${date}-${pre[0]}` : null;
};
const HOST = String.raw`(?:https?:\/\/(?:www\.)?blog\.toutantic\.net)?`;
const reDot = new RegExp(`(?<![\\w.:/@%-])${HOST}\\/(?:index\\.php)?\\?\\/?(?:post\\/)?(\\d{4})[\\/%2F]+(\\d\\d)[\\/%2F]+(\\d\\d)[\\/%2F]+([^)\\s"'<>#]+)(#[^)\\s"'<>]*)?`, 'gi');
const reP = new RegExp(`(?<![\\w.:/@%-])${HOST}\\/(?:index\\.php)?\\?(p|page_id|attachment_id)=(\\d+)`, 'gi');
const reAbs = /(?<![\w.:/@%-])https?:\/\/(?:www\.)?blog\.toutantic\.net\/([a-z0-9][a-z0-9._%-]*)\/?(?=[)\s"'<>#]|$)/gi;
const names = JSON.parse(fs.readFileSync(path.join(dir, '../../data/categories.json'), 'utf8')); // slug -> display name
const catBy = {}; for (const [slug, name] of Object.entries(names)) { catBy[norm(slug)] = slug; catBy[norm(name)] = slug; }
const reTag = new RegExp(`(?<![\\w.:/@%-])${HOST}\\/index\\.php\\?(?:(?:tag|category)\\/)?([^)\\s"'<>=#&]+)(?=[)\\s"'<>#]|$)`, 'gi');
const reQ = new RegExp(`(?<![\\w.:/@%-])${HOST}\\/index\\.php\\?q=([^)\\s"'<>#&]+)`, 'gi');
const used = new Set(); // categories that actually have a page
for (const d of fs.readdirSync(dir)) { const f = path.join(dir, d, 'index.md'); if (!fs.existsSync(f)) continue; const m = fs.readFileSync(f, 'utf8').match(/^categories: \[(.*)\]$/m); if (m) for (const c of JSON.parse(`[${m[1]}]`)) used.add(c); }
const log = [], bad = [];
for (const slug of fs.readdirSync(dir)) {
	const f = path.join(dir, slug, 'index.md'); if (!fs.existsSync(f)) continue;
	const src = fs.readFileSync(f, 'utf8'); const i = src.indexOf('\n---\n', 4); const fm = src.slice(0, i + 5); let body = src.slice(i + 5);
	const parts = body.split(/(```[\s\S]*?```)/); // leave code blocks alone
	for (let k = 0; k < parts.length; k += 2) {
		let t = parts[k];
		t = t.replace(reDot, (m, y, mo, d, rest, anchor = '') => { const s = dotclear(y, mo, d, rest); if (!s) { bad.push(`${slug}\tdotclear\t${m}`); return m; } log.push(`${slug}\t${m}\t/${s}/`); return `/${s}/${anchor}`; });
		t = t.replace(reQ, (m, q) => { log.push(`${slug}\t${m}\t/search/?q=${q}`); return `/search/?q=${q}`; });
		t = t.replace(reTag, (m, x) => { let d = x; try { d = decodeURIComponent(x); } catch {} const c = catBy[norm(d)]; if (!c) { log.push(`${slug}\t${m}\t/ (no category named "${d}": home page, like the old site)`); return '/'; } log.push(`${slug}\t${m}\t/category/${c}/`); return `/category/${c}/`; });
		t = t.replace(reP, (m, kind, id) => { const s = kind === 'p' ? byId.get(id) : null; if (!s) { bad.push(`${slug}\t${kind}\t${m}`); return m; } log.push(`${slug}\t${m}\t/${s}/`); return `/${s}/`; });
		t = t.replace(reAbs, (m, s) => { if (!slugs.has(s)) { if (!['category', 'page', 'author', 'images', 'public', 'wp-content', 'feed', 'rss.xml'].includes(s)) bad.push(`${slug}\tabs-unknown\t${m}`); return m; } log.push(`${slug}\t${m}\t/${s}/`); return `/${s}/`; });
		// links to an empty category (no page) -> home page; junk link targets written by the author -> keep the text, drop the link
		t = t.replace(/(?<=\]\()\/category\/([a-z0-9-]+)\/(?=\))/g, (m, c) => used.has(c) ? m : (log.push(`${slug}\t${m}\t/ (empty category)`), '/'));
		t = t.replace(/(?<!!)\[([^\[\]]*)\]\(\s*<?([^()<>]*?)>?\s*\)/g, (m, text, dest) => {
			const d = dest.trim();
			if (/^www\./i.test(d)) { log.push(`${slug}\t${m}\t${d} -> http://${d}`); return `[${text}](http://${d})`; }
			const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(d);
			const junk = !hasScheme && !/^(\/|#|\.\/)/.test(d) && (/^[.\u2026\-\s\[]*$/.test(d) || /\s/.test(d));
			if (!junk) return m;
			log.push(`${slug}\t${m.slice(0, 80)}\t(link dropped, text kept)`); return `${text.replace(/^\\?-\s/, '- ') || d}`;
		});
		t = t.replace(/\]\(<\s+([^\s<>]+)\s+>\)/g, (m, u) => (log.push(`${slug}\t${m}\t](${u})`), `](${u})`)); // stray spaces inside <url >
		// pseudo-tags in prose (e.g. <login>) would be swallowed as HTML: escape anything that is not a known tag
		t = t.replace(/(?<!\]\()<(\/?)([a-zA-Z][\w-]*)([^<>]*)>/g, (m, sl, name, rest) => rest.startsWith('://') || (!rest.startsWith(':') && /^(iframe|em|strong|br|b|i|a|img|p|div|span|sup|sub|u|ul|ol|li|blockquote|table|tr|td|th|h[1-6]|hr|center|font|code|pre)$/i.test(name)) ? m : `&lt;${sl}${name}${rest}&gt;`);
		parts[k] = t;
	}
	// code blocks: add a language (html if it looks like markup, else text); drop empty ones
	for (let k = 1; k < parts.length; k += 2) {
		const m = parts[k].match(/^```(\w*)\n([\s\S]*?)\n?```$/); if (!m) continue;
		if (!m[2].trim()) { parts[k] = ''; log.push(`${slug}\t(empty code block)\t(removed)`); continue; }
		if (!m[1]) { const lang = /^\s*</.test(m[2]) ? 'html' : 'text'; parts[k] = '```' + lang + '\n' + m[2] + '\n```'; log.push(`${slug}\t(code fence)\t${lang}`); }
	}
	const out = fm + parts.join(''); if (out !== src) fs.writeFileSync(f, out);
}
fs.mkdirSync(repDir, { recursive: true });
// cumulative: a re-run finds nothing left to rewrite, so keep earlier entries
const merge = (file, header, lines) => { const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').slice(1).filter(Boolean) : []; fs.writeFileSync(file, header + '\n' + [...new Set([...old, ...lines])].join('\n') + '\n'); };
merge(path.join(repDir, 'link-rewrites.tsv'), 'post\told\tnew', log);
fs.writeFileSync(path.join(repDir, 'link-unresolved.tsv'), 'post\tkind\turl\n' + bad.join('\n') + '\n');
console.log({ rewritten: log.length, unresolved: bad.length });
