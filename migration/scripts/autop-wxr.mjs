// Usage: node autop-wxr.mjs <in.xml> <out.xml>
// Applies a port of WordPress wpautop() to every <content:encoded>, because WordPress renders
// raw newlines through it at display time (posts without <p> would otherwise lose their paragraphs).
import fs from 'node:fs';
const [inp, out] = process.argv.slice(2);
const B = '(?:table|thead|tfoot|caption|col|colgroup|tbody|tr|td|th|div|dl|dd|dt|ul|ol|li|pre|form|map|area|blockquote|address|math|style|p|h[1-6]|hr|fieldset|legend|section|article|aside|hgroup|header|footer|nav|figure|figcaption|details|menu|summary)';
// Flash <object>/<embed> (dead tech) -> iframe for YouTube/Dailymotion, else a visible link. Never dropped silently.
export const embedLog = [];
export function fixEmbeds(c, slug = '') {
	return c.replace(/<object\b[\s\S]*?<\/object>|<object\b[^>]*>(?:\s*<param\b[^>]*?(?:\/>|>\s*(?:<\/param>)?))*|<embed\b[^>]*?(?:\/>|>(?:\s*<\/embed>)?)/gi, (m) => {
		const u = ((m.match(/(?:value|data|src)="(https?:\/\/[^"]+)"/i) || [])[1] || '').replace(/&amp;/g, '&');
		const yt = u.match(/youtube\.com\/v\/([\w-]{6,})/), dm = u.match(/dailymotion\.com\/swf\/(?:video\/)?([\w]+)/);
		const dim = 'width="560" height="315" frameborder="0" allowfullscreen';
		if (yt) { embedLog.push(`${slug}\tyoutube\t${yt[1]}`); return `<iframe ${dim} src="https://www.youtube-nocookie.com/embed/${yt[1]}"></iframe>`; }
		if (dm) { embedLog.push(`${slug}\tdailymotion\t${dm[1]}`); return `<iframe ${dim} src="https://www.dailymotion.com/embed/video/${dm[1]}"></iframe>`; }
		embedLog.push(`${slug}\tNEEDS-REVIEW\t${u}`);
		return `<p><a href="${u.replace(/"/g, '&quot;')}">[Contenu Flash externe, plus disponible]</a></p>`;
	});
}
// Dotclear wiki links [label|url(|lang|title)] -> <a>. Also fixes the obvious "ttp://" typo. Wording is untouched.
export const wikiLog = [];
export function fixWiki(c, slug = '') {
	if (c.includes('%%%')) { wikiLog.push(`${slug}\tline-break\t%%%`); c = c.replace(/[ \t]*%%%[ \t]*/g, '<br />\n'); }
	return c.replace(/\[([^\[\]|\n<>]+)\|((?:https?|ttp):\/\/[^\]|\s]+|\/[^\]|\s]*)(?:\|[^\]]*)?\]/g, (m, label, url) => {
		if (url.startsWith('ttp://')) { url = 'h' + url; wikiLog.push(`${slug}\tttp-fixed\t${url}`); }
		wikiLog.push(`${slug}\twiki-link\t${url}`);
		return `<a href="${url.replace(/&(?!amp;)/g, '&amp;')}">${label.trim()}</a>`;
	});
}
// Third-party/inline <script> is removed (privacy/security) and logged.
export const scriptLog = [];
export function stripScripts(c, slug = '') {
	return c.replace(/<script\b[\s\S]*?<\/script>/gi, (m) => { scriptLog.push(`${slug}\t${m.replace(/\s+/g, ' ').slice(0, 200)}`); return ''; });
}
export function wpautop(pee) {
	if (!pee.trim()) return '';
	pee = pee.replace(/\r\n?/g, '\n') + '\n';
	const keep = []; // protect <pre>, <script>, <style>, <object> contents
	pee = pee.replace(/<(pre|script|style|object)[\s\S]*?<\/\1>/gi, (m) => { keep.push(m); return `<pre-keep-${keep.length - 1}/>`; });
	pee = pee.replace(/<br\s*\/?>\s*<br\s*\/?>/gi, '\n\n');
	pee = pee.replace(new RegExp(`(<${B}[\\s/>])`, 'gi'), '\n\n$1').replace(new RegExp(`(</${B}>)`, 'gi'), '$1\n\n');
	pee = pee.replace(/\n\n+/g, '\n\n');
	pee = pee.split(/\n\s*\n/).filter((x) => x.trim()).map((x) => `<p>${x.replace(/^\n+|\n+$/g, '')}</p>\n`).join('');
	pee = pee.replace(new RegExp(`<p>\\s*(</?${B}[^>]*>)\\s*</p>`, 'gi'), '$1').replace(/<p>(<li[\s\S]+?)<\/p>/gi, '$1')
		.replace(/<p><blockquote([^>]*)>/gi, '<blockquote$1><p>').replace(/<\/blockquote><\/p>/gi, '</p></blockquote>')
		.replace(new RegExp(`<p>\\s*(</?${B}[^>]*>)`, 'gi'), '$1').replace(new RegExp(`(</?${B}[^>]*>)\\s*</p>`, 'gi'), '$1');
	pee = pee.replace(/(?<!<br \/>)\s*\n/g, '<br />\n');
	pee = pee.replace(new RegExp(`(</?${B}[^>]*>)\\s*<br />`, 'gi'), '$1').replace(/<br \/>(\s*<\/?(?:p|li|div|dl|dd|dt|th|pre|td|ul|ol)[^>]*>)/gi, '$1');
	pee = pee.replace(/<pre-keep-(\d+)\/>/g, (_, i) => keep[+i]);
	return pee.trim();
}
if (process.argv[1] && process.argv[1].endsWith('autop-wxr.mjs')) {
	const x = fs.readFileSync(inp, 'utf8');
	const parts = x.split('<item>');
	const done = parts.map((it, i) => i === 0 ? it : it.replace(/(<content:encoded><!\[CDATA\[)([\s\S]*?)(\]\]><\/content:encoded>)/, (_, a, c, z) => a + wpautop(stripScripts(fixWiki(fixEmbeds(c, (it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/) || [])[1]), (it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/) || [])[1]), (it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/) || [])[1])) + z));
	fs.writeFileSync(out, done.join('<item>'));
	fs.writeFileSync(out.replace(/\.xml$/, '-embeds.tsv'), embedLog.join('\n') + '\n');
	fs.writeFileSync(out.replace(/\.xml$/, '-wiki.tsv'), wikiLog.join('\n') + '\n');
	fs.writeFileSync(out.replace(/\.xml$/, '-scripts-removed.tsv'), scriptLog.join('\n') + '\n');
	console.log('autop written', out, 'embeds:', embedLog.length, 'wiki links:', wikiLog.length, 'scripts removed:', scriptLog.length);
}
