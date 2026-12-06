// Usage: node check-links.mjs <dist-dir>   (exit 1 if any internal link/asset is broken)
import fs from 'node:fs'; import path from 'node:path';
const dist = process.argv[2]; const broken = []; let pages = 0, links = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const exists = (u) => { const p = path.join(dist, decodeURIComponent(u)); if (fs.existsSync(p) && fs.statSync(p).isFile()) return true; return fs.existsSync(path.join(p, 'index.html')) || fs.existsSync(p + '.html'); };
for (const f of walk(dist).filter((x) => x.endsWith('.html'))) {
	pages++; const html = fs.readFileSync(f, 'utf8'); const rel = '/' + path.relative(dist, f).replace(/index\.html$/, '');
	for (const m of html.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
		let u = m[1]; if (/^(#|[a-z][a-z0-9+.-]*:(?!\/\/(www\.)?blog\.toutantic\.net))/i.test(u) && !/^https?:\/\/(www\.)?blog\.toutantic\.net/i.test(u)) continue;
		if (/^https?:\/\/(www\.)?blog\.toutantic\.net/i.test(u)) u = u.replace(/^https?:\/\/(www\.)?blog\.toutantic\.net/i, '') || '/';
		else if (/^(https?:)?\/\//.test(u)) continue;
		u = u.split('#')[0].split('?')[0]; if (!u) continue; if (!u.startsWith('/')) u = new URL(u, 'http://x' + rel).pathname;
		links++; if (!exists(u)) broken.push(`${rel}\t${m[1]}`);
	}
}
console.log(`${pages} pages, ${links} internal links, ${broken.length} broken`); if (broken.length) { console.log(broken.slice(0, 50).join('\n')); process.exit(1); }
