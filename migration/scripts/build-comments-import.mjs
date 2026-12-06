// Usage: node build-comments-import.mjs <comments-approved.xml> <comments-import.xml>
// Waline's WordPress importer reads <wp:comment_date_gmt> as UTC. On this blog the stored "GMT" values are really Paris local time
// (same issue as post dates), so convert them to true UTC. Nothing else is changed (the <link> keys stay as exported).
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
let n = 0;
const x = fs.readFileSync(inp, 'utf8').replace(/<wp:comment_date_gmt><!\[CDATA\[(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\]\]><\/wp:comment_date_gmt>/g, (_, d) => {
	n++; const z = Temporal.PlainDateTime.from(d.replace(' ', 'T')).toZonedDateTime('Europe/Paris', { disambiguation: 'compatible' }).toInstant();
	return `<wp:comment_date_gmt><![CDATA[${z.toString({ smallestUnit: 'second' }).replace('T', ' ').replace('Z', '')}]]></wp:comment_date_gmt>`;
});
fs.writeFileSync(out, x);
const total = (x.match(/<wp:comment>/g) || []).length, approved = (x.match(/<wp:comment_approved><!\[CDATA\[1\]\]>/g) || []).length, typed = (x.match(/<wp:comment_type><!\[CDATA\[comment\]\]>/g) || []).length, threaded = (x.match(/<wp:comment_parent>[1-9]/g) || []).length;
console.log({ comments: total, approved, typeComment: typed, threaded, datesConverted: n });
