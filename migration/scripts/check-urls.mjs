// Usage: node check-urls.mjs <base-url> [url-map.csv] [--concurrency=N]
// For every old_url in url-map.csv: 200 -> must return 200; 301 -> must return 301 to new_url, which must return 200 (one hop);
// 410 -> must return 410. Exit 1 on any failure. Do NOT point it at the live WordPress site above 2 req/s (use --concurrency=1).
import fs from 'node:fs';
const base = process.argv[2].replace(/\/$/, ''); const csv = process.argv.find((a, i) => i > 2 && a.endsWith('.csv')) || 'migration/url-map.csv';
const conc = +((process.argv.find((a) => a.startsWith('--concurrency=')) || '').slice(14) || 8);
const rows = fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1).map((l) => { const [o, n, s] = l.split(','); return { o, n, s: +s }; });
const get = (p) => fetch(base + p, { redirect: 'manual', headers: { 'user-agent': process.env.CHECK_UA || 'Mozilla/5.0 (X11; Linux x86_64) migration-url-check' } }); // workers.dev runs Browser Integrity Check: bare clients can get error 1010
const fails = []; let i = 0; const targetOk = new Map();
async function check(r) {
	const res = await get(r.o); await res.arrayBuffer();
	if (r.s === 200) { if (res.status !== 200) fails.push(`${r.o}\texpected 200 got ${res.status}`); return; }
	if (r.s === 410) { if (res.status !== 410) fails.push(`${r.o}\texpected 410 got ${res.status}`); return; }
	if (res.status !== 301) { fails.push(`${r.o}\texpected 301 got ${res.status}`); return; }
	const loc = new URL(res.headers.get('location'), base + '/'); const got = loc.pathname + loc.search;
	if (got !== r.n && decodeURIComponent(got) !== decodeURIComponent(r.n)) { fails.push(`${r.o}\tredirects to ${got}, expected ${r.n}`); return; }
	if (!targetOk.has(r.n)) { const t = await get(r.n); await t.arrayBuffer(); targetOk.set(r.n, t.status); }
	if (targetOk.get(r.n) !== 200) fails.push(`${r.o}\ttarget ${r.n} returns ${targetOk.get(r.n)} (second hop or missing)`);
}
await Promise.all(Array.from({ length: conc }, async () => { while (i < rows.length) await check(rows[i++]); }));
console.log(`${rows.length} URLs checked, ${fails.length} failures`); if (fails.length) { console.log(fails.slice(0, 60).join('\n')); process.exit(1); }
