// Usage: node sample-report.mjs <wxr> <content-dir> <build-content.json> <slugs-comma>
import fs from 'node:fs'; import path from 'node:path';
const [wxr, dir, rj, slugs] = process.argv.slice(2); const rep = JSON.parse(fs.readFileSync(rj, 'utf8'));
const items = Object.fromEntries(fs.readFileSync(wxr, 'utf8').split('<item>').slice(1).map((i) => [i.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/)[1], i]));
console.log('| Post | Embeds / special HTML | Images ok / missing / external | Legacy internal links | Words WP → MD |\n|---|---|---|---|---|');
for (const s of slugs.split(',')) {
	const raw = items[s].match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]>/)[1]; const md = fs.readFileSync(path.join(dir, s, 'index.md'), 'utf8').replace(/^---[\s\S]*?\n---\n/, '');
	const sp = ['iframe', 'object', 'embed', 'script', 'pre', 'table', 'font', 'center'].filter((t) => new RegExp(`<${t}\\b`, 'i').test(raw)).join(', ') || '–';
	const ok = rep.imgOk.filter((x) => x.startsWith(s + ':')).length, miss = rep.imgMissing.filter((x) => x.startsWith(s + ':')).length;
	const ext = (raw.match(/<img[^>]+src="https?:\/\/(?!blog\.toutantic\.net)/gi) || []).length;
	const leg = (md.match(/(blog\.toutantic\.net|\()\/?index\.php\?[^)\s]*|[?&]p=\d+/g) || []).length;
	const w = (h) => (h.match(/[\p{L}\p{N}]+/gu) || []).length;
	console.log(`| \`${s}\` | ${sp}${/\|(https?:|ttp:)/.test(md) ? ', wiki-syntax links' : ''} | ${ok} / ${miss} / ${ext} | ${leg} | ${w(raw.replace(/<[^>]+>/g, ' '))} → ${w(md.replace(/\]\([^)]*\)/g, ' ').replace(/<[^>]+>/g, ' '))} |`);
}
