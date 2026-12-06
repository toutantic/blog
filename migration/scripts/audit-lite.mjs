// Usage: node audit-lite.mjs <dist-dir> <path>...   Lightweight HTML audit (no browser): size, SEO and accessibility basics.
import fs from 'node:fs'; import path from 'node:path';
const [dist, ...paths] = process.argv.slice(2);
for (const p of paths) {
	const f = p.endsWith('.html') ? path.join(dist, p) : path.join(dist, p, 'index.html'); const h = fs.readFileSync(f, 'utf8'); const kb = (Buffer.byteLength(h) / 1024).toFixed(1);
	const imgs = [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
	const checks = { 'html lang': /<html[^>]*lang="fr"/.test(h), title: /<title>[^<]+<\/title>/.test(h), 'meta description': /<meta name="description" content="[^"]+"/.test(h), 'canonical or noindex': /rel="canonical"|content="noindex"/.test(h), viewport: /name="viewport"/.test(h), 'exactly one h1': (h.match(/<h1\b/g) || []).length === 1, 'all img have alt': imgs.every((i) => /\balt=/.test(i)), 'og:title': /property="og:title"/.test(h) };
	const ext = [...new Set([...h.matchAll(/\s(?:src|href)="(https?:\/\/(?!blog\.toutantic\.net)[^/"]+)/g)].map((m) => m[1]))];
	const scripts = (h.match(/<script\b/g) || []).length; const css = [...h.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].length;
	console.log(`${p}: html ${kb} KB, ${imgs.length} img, ${scripts} script tags, ${css} stylesheets; ${Object.entries(checks).filter(([, v]) => !v).map(([k]) => 'MISSING ' + k).join(', ') || 'all basic checks OK'}`);
}
