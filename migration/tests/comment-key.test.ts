// Run: node --test migration/tests/comment-key.test.ts   (reads ../private/comments-import.xml, skipped when absent)
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { commentKey } from '../../src/lib/comment-key.ts';

const parsePageKey = (k: string) => { try { return new URL(k).pathname; } catch { return k; } }; // copy of Waline's importer helper (admin/src/utils/transformImport.js)
const xml = '../private/comments-import.xml';

test('commentKey equals the key Waline stores for the real WXR items', { skip: !fs.existsSync(xml) }, () => {
	const items = fs.readFileSync(xml, 'utf8').split('<item>').slice(1).filter((i) => i.includes('<wp:comment>'));
	assert.equal(items.length, 222);
	let checked = 0;
	for (const it of items) {
		const link = it.match(/<link>([^<]*)<\/link>/)![1];
		const slug = it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/)![1];
		const fm = fs.readFileSync(path.join('src/content/blog', slug, 'index.md'), 'utf8');
		const legacyUrl = fm.match(/^legacyUrl: "(.*)"$/m)![1];
		assert.equal(commentKey({ slug, legacyUrl }), parsePageKey(link), slug);
		checked++;
	}
	assert.equal(checked, 222);
});

test('10 real entries, spelled out', { skip: !fs.existsSync(xml) }, () => {
	const items = fs.readFileSync(xml, 'utf8').split('<item>').slice(1).filter((i) => i.includes('<wp:comment>')).slice(0, 10);
	for (const it of items) {
		const link = it.match(/<link>([^<]*)<\/link>/)![1], slug = it.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/)![1];
		assert.equal(commentKey({ slug, legacyUrl: link }), `/${slug}/`);
		assert.match(commentKey({ slug, legacyUrl: link }), /^\/[^/]+\/$/); // leading AND trailing slash
	}
});

test('new posts get the canonical path with the same normalisation', () => {
	assert.equal(commentKey({ slug: 'mon-nouveau-billet' }), '/mon-nouveau-billet/');
	assert.equal(commentKey({ slug: 'a', legacyUrl: 'https://blog.toutantic.net/a/?ref=feed#x' }), '/a/'); // query and hash dropped
});
