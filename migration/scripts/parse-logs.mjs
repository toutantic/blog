// Usage: node parse-logs.mjs <logs-dir> <out-dir>
// Aggregates Apache combined logs into PII-free URL statistics (no IPs, no user agents kept).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const [dir, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const re = /^\S+ \S+ \S+ \[([^\]]+)\] "(\w+) (\S+) [^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"/;
const botRe = /bot|crawl|spider|slurp|semrush|ahrefs|bing|facebook|curl|python|wget|go-http|scrapy/i;
const files = fs.readdirSync(dir).filter(f => f.startsWith('blog_access.log'));
const agg = new Map(); let lines = 0, bad = 0, minD = null, maxD = null;
for (const f of files) {
  const buf = fs.readFileSync(path.join(dir, f));
  const txt = (f.endsWith('.gz') ? zlib.gunzipSync(buf) : buf).toString('utf8');
  for (const l of txt.split('\n')) {
    if (!l) continue; lines++;
    const m = re.exec(l); if (!m) { bad++; continue; }
    const [, d, method, url, status, ua] = m;
    if (method !== 'GET' && method !== 'HEAD') continue;
    let p = url, q = '';
    const i = url.indexOf('?'); if (i >= 0) { p = url.slice(0, i); q = url.slice(i + 1); }
    try { p = decodeURIComponent(p); } catch {}
    // Keep only the shape of the query string (parameter names or raw legacy key), not values
    let qshape = '';
    if (q) qshape = q.includes('=') ? q.split('&').map(x => x.split('=')[0]).sort().join('&') : '(bare:' + decodeURIComponent(q).slice(0, 80) + ')';
    const key = [p, qshape, status, botRe.test(ua) ? 'bot' : 'human'].join('\t');
    agg.set(key, (agg.get(key) || 0) + 1);
  }
}
const rows = [...agg].map(([k, n]) => ({ k: k.split('\t'), n }));
const skip = /^\/(wp-content\/(plugins|themes|cache)|wp-includes|wp-admin|wp-cron|wp-json)/;
const w = (name, arr) => fs.writeFileSync(path.join(out, name), arr.join('\n') + '\n');
const fmt = r => `${r.n}\t${r.k[2]}\t${r.k[3]}\t${r.k[0]}${r.k[1] ? '?' + r.k[1] : ''}`;
const sorted = rows.filter(r => !skip.test(r.k[0])).sort((a, b) => b.n - a.n);
w('logs-top-urls.tsv', sorted.slice(0, 500).map(fmt));
w('logs-404.tsv', sorted.filter(r => r.k[2] === '404').slice(0, 500).map(fmt));
w('logs-query-urls.tsv', sorted.filter(r => r.k[1] && r.k[2] !== '404').slice(0, 500).map(fmt));
w('logs-query-shapes.tsv', Object.entries(sorted.filter(r => r.k[1]).reduce((a, r) => { const s = r.k[1].replace(/\(bare:.*\)/, '(bare)'); const kk = (r.k[0] === '/' ? '/' : r.k[0].replace(/\/\d+\//, '/N/')) + ' ?' + s; a[kk] = (a[kk] || 0) + r.n; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 100).map(([k, n]) => n + '\t' + k));
console.log({ files: files.length, lines, unparsed: bad, distinctKeys: agg.size });
