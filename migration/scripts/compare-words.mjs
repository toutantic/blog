// Usage: node compare-words.mjs <wxr> <content-dir> [--only=a,b] > report
// Word count of WP post_content (tags stripped, entities decoded) vs migrated Markdown body.
import fs from 'node:fs'; import path from 'node:path';
const [wxr, dir] = process.argv.slice(2);
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const words = (s) => (s.match(/[\p{L}\p{N}]+/gu) || []).length;
const dec = (s) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&[a-z]+;/gi, ' ');
// tags are removed first, then entities decoded (escaped code such as &lt;style&gt; counts as words, like in a code block)
const strip = (h) => dec(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
const md = (m) => { const parts = m.replace(/^---\n[\s\S]*?\n---\n/, '').split(/(```[\s\S]*?```)/); return parts.map((x, i) => i % 2 ? x.replace(/```\w*/g, ' ') : dec(x.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\]\([^)]*\)/g, ' ').replace(/<[^>]+>/g, ' '))).join(' '); };
let out = [], bad = 0, n = 0;
for (const it of fs.readFileSync(wxr, 'utf8').split('<item>').slice(1)) {
	const slug = it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/)[1]; if (only.length && !only.includes(slug)) continue;
	const f = path.join(dir, slug, 'index.md'); if (!fs.existsSync(f)) continue;
	const a = words(strip(it.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]>/)[1])), b = words(md(fs.readFileSync(f, 'utf8')));
	const d = a ? (b - a) / a : 0; n++;
	if (Math.abs(d) > 0.05) { bad++; out.push(`${slug}\twp=${a}\tmd=${b}\t${(d * 100).toFixed(1)}%`); }
}
console.log(`${n} compared, ${bad} outside ±5%`); console.log(out.join('\n'));
