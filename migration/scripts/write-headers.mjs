// Usage: STAGING=1 node write-headers.mjs <dist-dir>
// Staging builds must not be indexed: writes dist/_headers (X-Robots-Tag) and a Disallow-all robots.txt.
// Production builds (STAGING unset) write nothing. The Worker also sets X-Robots-Tag when env NOINDEX=1 (it covers Worker-served pages).
import fs from 'node:fs'; import path from 'node:path';
const dist = process.argv[2];
if (process.env.STAGING === '1') {
	fs.writeFileSync(path.join(dist, '_headers'), '/*\n  X-Robots-Tag: noindex\n');
	fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
	console.log('staging: noindex headers written');
} else console.log('production build: no noindex');
