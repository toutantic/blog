# Migration report: Phase 0 (inventory)

Date: 2026-12-06. Source: blog.toutantic.net ("Toutantic"). All data read with SELECT only. Raw extracts are in `private/inventory/` (gitignored).

## Site settings
| Item | Value |
|---|---|
| siteurl / home | https://blog.toutantic.net |
| permalink_structure | `/%postname%/` (no date in URL) |
| category_base / tag_base | default (`/category/`), no tags exist |
| blog_public | 1 |
| Theme | twentysixteen |
| rss_use_excerpt | 0 (full-content feed), 10 items |
| DB version | 61833 (recent WP 6.x) |
| Locale | WPLANG empty; content is French |

## Content
| post_type | status | count |
|---|---|---|
| post | publish | 454 |
| post | draft | 4 |
| page | draft | 1 (`privacy-policy`, WP default) |
| revision | inherit | 5 |
| attachment | any | 0 |
| custom types | any | 0 |

- Published posts: 2004-04-06 to 2011-04-09. No `0000-00-00` dates, no duplicate or empty slugs.
- Drafts: `dev`, `tout-pour-la-musique`, `test-writetomyblog`, `pression-sur-free` (slugs start with `YYYY-MM-DD-N-`, Dotclear leftovers).
- 38 categories (11 with posts in the WP sitemap). Biggest: blog 350, uncategorized 30, dadvsi 27, web 17, divers 15. **No tags.**
- Authors: published posts have `post_author = 1` (452) and `6` (2). **Only user ID 6 (`aurel`) exists in `wp_users`.** Author 1 has been deleted.
- No shortcodes and no Gutenberg blocks (the regex hits are bracketed text such as `[Google ...]`). Content is old HTML.
- Content patterns (published posts): 98 with `<img>`, 3 `<iframe>`, 3 `<pre>`, 1 `<script>`, 10 YouTube mentions, 46 mention `blog.toutantic.net`, 25 contain `?p=` links.
- Post metadata: no SEO plugin keys, no featured images (`_thumbnail_id` absent). Descriptions will be generated from the excerpt or first paragraph.

## Plugins (active)
akismet, dotclear2-importer, jetpack, wp-super-cache. None affects URLs or content (no SEO, redirect, shortcode, multilingual or AMP plugin).

## Comments
| Type | Status | Count |
|---|---|---|
| comment | approved | 1261 |
| comment | spam | 186 |
| pingback | approved | 1 (excluded) |
| pending | | 0 |

- 0 threaded comments (`comment_parent > 0`).
- **634 of the 1261 approved comments have `comment_post_ID = 0`**: they are attached to no post (dates 2004-09 to 2009-06, from the Dotclear import). The other 627 are on 223 published posts. No metadata links the 634 to a post.

## Media
- There is **no usable `wp-content/uploads`** (396K). Images live in `/var/www/blog/images/` (3.5 MB) and `/var/www/blog/public/` (1.1 MB): 198 files, about 4.6 MB total.
- No file over 25 MiB. No generated thumbnails (`-NNNxNNN`). Dotclear-style `.TN__.` thumbnails exist (`foo.TN__.png` next to `foo.png`).
- Content references 120 local media files and 54 external ones. Local refs use `/images/...` and `/blog/images/...`.
- **40 local references do not resolve to a file on disk**: 38 `/blog/images/*` plus 2 others. The live site also returns 404 for the `/blog/images/` ones, so they are already broken today. List: `private/inventory/missing-local-media.txt`.

## Public URLs (1,090 generated from the DB, `private/inventory/urls-from-db.txt`)
Home 1, posts 454, categories 11 (the 27 others are empty; WP would show an empty archive), category pagination and feeds 97 (e.g. `blog` has 35 pages), author 1 + `/author/aurel/page/2..46/` + feed, `/page/2..46/` 45, month archives 59, year archives 7, `/feed/` and `/comments/feed/` 2, per-post feeds for 413 open posts. Total 1,090 in `urls-from-db.txt`. Day archives (`/YYYY/MM/DD/`) and date-archive pagination are not listed: they fall under the redirect-archives decision.
The permalink column of `permalinks.tsv` was diffed against the 454 sitemap `<loc>`: identical. `legacyUrl` can use it.
Cross-check with the live `wp-sitemap.xml`: posts 454 = DB 454; categories 11 (non-empty only); users 1; pages 1 (home). The old `/sitemap.xml` returns 301 to `wp-sitemap.xml`.
Access logs: not readable without root (`/var/log/apache2` denied), so no most-requested or query-string URLs yet.

## Decisions needed
1. **634 orphan comments (post_ID = 0).** Options: drop them (only 627 comments migrate), or I try to match them to posts by date and content heuristics and you review the result.
2. **Author ID 1 is missing.** Proposed: all posts get `author: "aurel"`.
3. **4 draft posts and the draft page.** Proposed: do not migrate (the plan says drafts are excluded from the build).
4. **40 broken image references.** Proposed: keep the text, drop or comment out the broken `<img>`, list them in the report. Or you may have the originals.
5. **Date archives** (`/2007/05/`): WP serves them. Proposed: keep them (66 pages, no redirect needed) or 301 them to the home or categories.
6. **Per-post comment feeds** (`/<slug>/feed/`): proposed 301 to the post.
7. **Access logs:** can you export the last 90 days of the Apache log to `private/`? It would let me find query-string URLs.
8. **Security note:** the `blog` DB user has full write grants (INSERT, DROP, ALTER...). I used SELECT only. You may want a SELECT-only user for next time.
9. Media strategy: all media is tiny (about 4.6 MB), so the plan suggests keeping it in the repo and skipping R2. Confirm.

---

# Phase 0 addendum: decisions and log analysis (2026-12-06)

## Human decisions
Orphan comments: try to match. Author: `aurel`. Broken images: keep text, drop `<img>`. Drafts: skip. Date archives: redirect. Per-post comment feeds: 301 to the post. Media: stay in the repo.

## Orphan comments (634 with post_ID = 0): resolved
- **622 are exact duplicates** (same date, author and text) of comments already attached to posts (comment IDs differ by a constant 1289: the Dotclear import ran twice). Nothing to re-attach.
- **12 are spam or empty** that Akismet missed (gibberish, link spam, one empty comment). IDs in `private/comments-orphans-unmatched.json`. Dropped.
- **Result: 627 approved comments on 222 posts migrate.** This is the number the Phase 9 check must match (not 1261).

## Access logs (`private/` logs, 22 Nov to 6 Dec 2026: only 15 days, not 90)
176,341 lines parsed by `migration/scripts/parse-logs.mjs` (IPs and user agents are not kept; output in `private/inventory/logs-*.tsv`).
Legacy URL families still requested and **needing redirects**:
| Pattern | Hits | Plan |
|---|---|---|
| `/?p=ID` | 4,123 | Worker, via `wpId` map |
| `/?feed/atom`, `/index.php?feed/atom`, `/index.php?feed/rss2` | about 2,200 | Worker, 301 to `/rss.xml` |
| `/rss.php` | 687 | `_redirects` 301 to `/rss.xml` |
| `/?YYYY%2FMM%2FDD%2FN-slug`, `/?post/YYYY/MM/DD/N-slug`, `/index.php?YYYY/MM/DD/N-slug` (old Dotclear URLs) | several hundred | Worker: rewrite to `/YYYY-MM-DD-N-slug/` and check the slug exists |
| `/page/N/?<legacy key>` (crawlers) | about 54,000 | Worker only for a known legacy key, else serve `/page/N/` (query ignored by assets) |
| `?replytocom=ID` on posts | 700+ | query is ignored by static assets, nothing to do |
| `/?s=term`, `/page/N/?q` | 600+ | `/search/?q=` |
| `/?author=1` | 133 | 301 to `/author/aurel/` |
| `/wp-login.php` | 1,819 | 410 |
- `/blog/images/*` are the most requested 404s (about 3,000): the 38 missing images. No fix possible (originals lost).
- Scanner noise (`.env`, `.git`, `.aws`) is ignored.
- Rule check: 430 of 454 slugs match `YYYY-MM-DD-N-` exactly; the other 24 also start with the date. The Dotclear mapping is validated per post in Phase 5.

## Dates
`post_date_gmt` equals `post_date` for all 454 posts and `gmt_offset` is 0, so the stored "GMT" is really **local time** (Dotclear import). Decision: treat stored dates as `Europe/Paris` and write ISO 8601 with the Paris offset (+01:00 or +02:00). Reason: writing them as UTC would shift every displayed time by 1 or 2 hours. URLs are not affected (no date in the permalink).

## Phase 1 export (done)
Without wp-cli, `migration/scripts/export-wxr.mjs` builds the WXR from SELECT queries.
| File (in `private/`) | Content |
|---|---|
| `export.xml` | 454 published posts, 38 category declarations, author `aurel` |
| `comments-approved.xml` | 222 posts carrying 627 approved comments (type `comment`, parents preserved, none threaded) |
| `comments-orphans.json`, `comments-orphans-unmatched.json` | the 634 / 12 comments discussed above |
| `inventory/permalinks.tsv` | wpId, slug, permalink, dates, categories |
No SEO plugin and no featured images exist, so there is no SEO metadata to extract.
