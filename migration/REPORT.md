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


---

# Phase 3: 10-post sample (2026-12-06) — awaiting approval

Pipeline: `migration/scripts/convert.sh` = `autop-wxr.mjs` (wpautop + Flash embeds) → `wordpress-export-to-markdown@3` with images disabled → `build-content.mjs` (front matter, description, Paris dates, media copy). Converter run on all 454 posts: no failure. The sample is in `src/content/blog/` (10 posts, schema validates, `astro build` OK, 14 pages).

## Sample table
| Post | Embeds / special HTML | Images ok / missing / external | Legacy internal links | Words WP → MD |
|---|---|---|---|---|
| `2004-10-08-12-flickr` | – | 0 / 0 / 1 | 0 | 11 → 12 |
| `2004-10-18-20-revue-de-blog` | –, wiki-syntax links | 0 / 0 / 0 | 0 | 245 → 245 |
| `2006-03-31-317-drm-merde` | object | 0 / 0 / 0 | 0 | 91 → 91 |
| `2006-07-05-346-dancing-around-the-world` | iframe, object | 0 / 0 / 0 | 0 | 42 → 42 |
| `2004-11-20-52-comment-alerter-les-utilisateurs-dinternet-explorer` | pre | 0 / 1 / 0 | 0 | 281 → 281 (code block) |
| `2005-06-06-169-la-confiance-n-est-plus-la-pourvu-que-ce-ne-soit-pas-pire` | table | 0 / 0 / 0 | 0 | 714 → 714 |
| `2007-01-10-386-observatoire-presidentiellefr` | script, center | 1 / 0 / 0 | 1 | 39 → 40 |
| `2009-05-20-le-cahier-des-charges-d-hadopi` | – | 1 / 0 / 0 | 0 | 746 → 743 |
| `2011-04-09-une-dsi-pour-la-france-pour-quoi-faire` | – | 1 / 0 / 0 | 0 | 512 → 512 |
| `2005-01-20-93-societe-tu-mauras-pas` | – | 0 / 1 / 0 | 0 | 514 → 514 |

Word counts: `compare-words.mjs` finds **0 of 10 outside ±5%** (the naive counts in the last column are only indicative).

## Problems found and how they are handled
1. **28 posts have no `<p>`** (raw text): WordPress renders them through `wpautop`, the converter does not. Fixed by porting `wpautop` (applied before conversion).
2. **Flash `<object>`/`<embed>` were silently dropped by the converter.** Now rewritten before conversion: 9 YouTube → privacy-friendly `youtube-nocookie` iframe, 3 Dailymotion → iframe, **5 cannot be embedded** (vpod.tv, Google Video, Picasa slideshow, TravelPod, CollegeHumor) → replaced by a visible link line "[Contenu Flash externe, plus disponible]". List: `private/export-autop-embeds.tsv`. On the live site the 3 unclosed `<object>` tags are already broken.
3. **Dotclear wiki syntax in 20 posts** (`*[label|url]`, `[label|url]`): shown as plain text on the live site today, and kept as is. Proposal: convert to normal Markdown links (formatting only, wording unchanged). **Your decision.** List: `private/inventory/wiki-syntax-posts.txt`.
4. **Legacy internal links** remain (`http://blog.toutantic.net/index.php?2007/01/09/384-…`, `/index.php?post/2008/12/18/…`). They are rewritten in Phase 4 with the slug map.
5. **Thumbnails**: `foo.TN__.png` and `.name_m.jpg` resolve to the original (`foo.png`, `name.png`); a thumbnail wrapped in a link to the same original becomes a single image.
6. **Broken images** removed (2 in the sample: `IeAlert.png`, `renaud.jpg`) and listed in `build-content.json`.
7. **Third-party `<script>` embed** in `2007-01-10-386-observatoire-presidentiellefr` (`observatoire-presidentielle.fr/flash/embed.js`, a Flash widget). It is kept as is now; privacy/security-wise I propose removing it and listing it. **Your decision.**
8. Descriptions: 9 of 10 generated from the first paragraph (only 32 of 454 posts have an excerpt). Expect about 420 generated descriptions on the full run; I flag them in the final report.
9. **Dates: please confirm** that stored times are Paris local time (see Phase 0 addendum). Example: post `2007-01-10-386-…` is written `2007-01-10T22:39:42+01:00`; if the real publication time was 21:39 UTC-style, tell me and I will switch to UTC.

## How to look at it
`astro preview` is running bound to 127.0.0.1:4321 on the server. From your machine: `ssh -L 4321:127.0.0.1:4321 vps704763`, then open http://localhost:4321/. Posts to check: the 10 slugs in the table, e.g. `/2004-10-18-20-revue-de-blog/`, `/2006-03-31-317-drm-merde/`, `/2006-07-05-346-dancing-around-the-world/`, `/2004-11-20-52-comment-alerter-les-utilisateurs-dinternet-explorer/`.

---

# Phase 3 (full run) and Phase 4: content cleanup (2026-12-06)

Sample approved by the human; decisions applied: dates = Paris local time, wiki links converted, third-party script removed.
Run: `migration/scripts/convert.sh` (all 454 posts) then `migration/scripts/cleanup.mjs`. Both are idempotent (cleanup re-run: 0 changes).

## Results
| Check | Result |
|---|---|
| Posts converted | 454 / 454, schema errors 0 |
| `astro build` | 598 pages, 0 errors |
| Images copied beside posts / broken refs removed | 77 resolved (+ thumbnails folded into originals) / 37 removed (`migration/broken-images.txt`) |
| Descriptions | 32 from excerpt, **422 generated** from the first paragraph (≤160 chars) |
| Word count within ±5% of WP | 434 of 454; the 20 outliers are all Dotclear wiki-syntax posts whose raw URLs no longer count as words (checked, no text lost) |
| Internal links rewritten | 57 (`migration/link-rewrites.tsv`), 0 unresolved (`link-unresolved.tsv`) |
| Broken internal links in `dist/` | 0, except the header link `/search/` (page comes in Phase 6) |

## Rules applied (all scripted)
1. `wpautop` port before conversion (28 posts without `<p>`).
2. Flash `<object>`/`<embed>`: 9 YouTube + 3 Dailymotion → iframe (nocookie); 5 others → visible link "[Contenu Flash externe, plus disponible]" (`private/export-autop-embeds.tsv`; posts: vpod.tv, Google Video, Picasa slideshow, TravelPod, CollegeHumor).
3. Dotclear wiki: `[label|url]` → link (97 links in 20 posts, one `ttp://` typo fixed), `%%%` → line break (9 posts).
4. `<script>`: 2 tags removed from one post (observatoire-presidentielle.fr widget), logged.
5. Internal links: Dotclear `index.php?YYYY/MM/DD/N-slug`, `?post/…`, `?p=ID`, absolute `blog.toutantic.net/slug/` → `/slug/`. Matches are anchored so external URLs (e.g. `bucheron.net/.../index.php?2004/…`) are never touched.
6. Pseudo-tags in prose (`<login>`, `<body>`, `<em:maxVersion>`) escaped so the browser does not swallow them. Markdown link targets and autolinks are left alone.
7. Code blocks get a language (`html` or `text`), one empty block removed.
8. Not changed: wording, French non-breaking spaces, smart quotes.

## Still open
- Link-only references to images that were never on disk stay removed (decision 3 in Phase 0).
- No Gutenberg comments, no shortcodes, no unknown shortcodes: nothing to list.

---

# Phase 5: URLs and redirects (2026-12-06) — awaiting approval

## Verified Cloudflare facts (docs read 2026-12-06, not memory)
- `_redirects`: only 301/302/303/307/308 and 200 (relative proxy). **404 and 410 are not supported**, so the `410` answers are produced by the Worker.
- Splat `*` is greedy over several segments (one per rule); placeholder `:name` stops at `/`. Limits: 2,000 static + 100 dynamic rules, 1,000 characters per rule. Top-most matching rule wins; static before dynamic. Query-parameter matching is unsupported, so query-string URLs need the Worker.
- Trailing-slash matching of `_redirects` is **undocumented**: I wrote both `/feed/` and `/feed`. Local `wrangler dev` behaves as expected; **must be re-verified on staging**.
- `_headers` (`X-Robots-Tag` works, 100 rules max) is **not applied to Worker-generated responses**, so the Worker also adds `X-Robots-Tag: noindex` when `NOINDEX=1` (staging only).

## Design (as built)
| Layer | What |
|---|---|
| Same URL, no redirect | home, 454 posts, 11 categories (+ pagination), author (+ pagination), `/page/N/` |
| Old media | `images/` and `public/` copied to `public/`: **same URLs, no redirect** (156 files, 4.3 MB; the dot-prefixed thumbnails were already 404 on the live site and are not copied). `/blog/images/*` → 301 `/images/*` |
| `public/_redirects` (18 static + 11 dynamic rules, free) | `/feed/`, `/comments/feed/`, `/rss.php` → `/rss.xml`; category/author feeds → `/rss.xml`; **per-post `/<slug>/feed/` → `/<slug>/`**; WP sitemaps and `/sitemap.xml` → `/sitemap-index.xml`; year archives `/2005/` and `/2005/*` (month, day, pagination) → `/` |
| Worker `worker/index.ts` (`run_worker_first`: `/`, `/index.php`, `/wp-login.php`, `/xmlrpc.php`, `/wp-admin/*`) | `?p=`, `?page_id=`, `?attachment_id=`, `?cat=`, `?tag=`, `?author=`, `?m=`, `?feed`, `?s=` → `/search/?q=`; **Dotclear forms** `/?YYYY%2FMM%2FDD%2F…`, `/?post/…`, `/index.php?…`, `/?feed/atom`; 410 for `/wp-login.php`, `/xmlrpc.php`, `/wp-admin/*`; unknown `?p=` → 404 |
| Not in the Worker | `/page/*`: `/page/N/?junk` stays a plain 200 asset (about 54,000 crawler hits in 15 days would otherwise be billed) |

## Numbers
- `migration/url-map.csv`: **2,485 rows**: 597 `200`, 1,884 `301`, 4 `410`.
- `check-urls.mjs` against local `wrangler dev`: **2,484 of 2,485 pass**. The one failure, `/?s=drm → /search/?q=drm`, fails only because `/search/` is built in Phase 6.
- Log replay (15 days): of 4,021 hits on legacy bare queries (`/?2005/…`, `/?post/…`), **3,925 redirect to the right post**; 96 are keyword queries (`/?tag/DRM`, `/?Dadvsi`) with no target and keep serving the home page, as WordPress did.
- Worker load estimate: home page views (about 5,600 human in 15 days) + legacy query hits: a few hundred per day, far below the Free plan's 100,000 requests/day.

## Decisions (human, 2026-12-06) — Phase 5 approved
1. Date archives → `/` (301): accepted.
2. 27 empty categories → `/` (301): 27 static rules added.
3. Keyword queries (`/?tag/DRM`, `/?Dadvsi`, `?tag=P2P`) → the category with the same name (Worker, name normalised); names with no category (e.g. `Stop DRM`) still serve the home page.
4. `/wp-login.php` and `/xmlrpc.php` → 410 from the Worker: accepted.
5. Staging noindex: `npm run build:staging` writes `dist/_headers` and a Disallow-all `robots.txt` (not `public/`); production builds write nothing.
Final numbers: `url-map.csv` 2,534 rows (597×200, 1,933×301, 4×410); `_redirects` 45 static + 11 dynamic rules; `check-urls` local: 2,533 pass, 1 expected failure (`/?s=drm`, needs `/search/` from Phase 6).

---

# Phase 6: feature parity (2026-12-06)

| Feature | Result |
|---|---|
| Categories, author, pagination | at the WordPress URLs, no `/page/1/` (Phase 2). No tags exist on this blog, so no tag pages. Date archives are redirected (Phase 5) |
| RSS `/rss.xml` | 10 latest posts, **full content** (like WP `rss_use_excerpt=0`), sanitised, absolute image/link URLs, `<link rel=alternate>` in `<head>`. **Original GUIDs kept** (`http://blog.toutantic.net/?p=ID`, `isPermaLink=false`), so feed readers will not re-list items. `/feed/` and legacy `rss.php`, `?feed=…` redirect to it |
| Sitemap | `sitemap-index.xml`, 597 canonical URLs, `/search/` and the 404 page excluded |
| Search | Pagefind: `npm run build` = `astro build && pagefind --site dist`; 454 posts indexed (`data-pagefind-body` on posts only); `/search/` page prefilled from `?q=` (`/?s=` redirects there) |
| Related posts | 3 per post at build time. **No tags exist**, so categories are used, ignoring the catch-alls `blog` and `uncategorized`, rare categories weighted higher, ties and posts without a specific category fall back to the nearest posts in time |
| Analytics | Cloudflare Web Analytics snippet, rendered only if `PUBLIC_CF_BEACON_TOKEN` is set (`.env.example`; no token committed) |
| Contact form | none in WP (no form plugin): nothing to build |
| 404 | `dist/404.html`, `noindex`, no canonical |

## Checks
- `check-links.mjs dist`: **599 pages, 10,176 internal links, 0 broken**.
- `check-urls.mjs` against local `wrangler dev`: **2,534 of 2,534 URLs OK** (597×200, 1,933×301 one hop, 4×410).
- Content fixes found while linking (all in `link-rewrites.tsv`): own-host legacy `index.php?tag/X`, `?Dadvsi`, `?q=term` links → category / `/search/`; links to empty categories → `/`; author-made junk link targets (`[…](…)`, text used as a URL, `www.x` without scheme) → text kept, link dropped or fixed; stray spaces in `<url >`.
- Left as is on purpose: 53 links to `aurel.is.free.fr/blog/index.php?…` (an older external host of this blog, outside the migration) and links to other blogs.

---

# Phase 7: comments / Waline (2026-12-06) — awaiting the human's staging tests

Nothing was deployed or imported. Details and checks: `migration/WALINE_SETUP.md`.

## What the importer stores (read from walinejs/waline PR #3869, `packages/admin/src/utils/transformImport.js`)
- Page key `url` = `new URL(<item><link>).pathname`: origin stripped, query/hash dropped, **trailing slash kept**, no lowercasing, no decoding. `<guid>` and `<wp:post_name>` are not used. The server does no normalisation (exact match on `path`).
- Only `wp:comment_type` `comment` (or empty) is kept: pingbacks and trackbacks are both dropped. Status `1` → approved, `spam` → spam, anything else → waiting. `comment_date_gmt` is read as **UTC** (falls back to local `comment_date`). The import is **destructive** (deletes existing comments first) and runs from the admin UI, one request per comment.

## Done
| Item | Result |
|---|---|
| `commentKey(post)` in `src/lib/comment-key.ts` | `legacyUrl` pathname for migrated posts, `/<slug>/` for new ones; test with all **222** real items of `comments-import.xml` (and 10 spelled out): 3/3 pass |
| `private/comments-import.xml` | **627 comments, all approved, type `comment`, 0 threaded**, on 222 posts. = approved comments attached to published posts (Phase 0 addendum). Only change versus the export: `comment_date_gmt` converted Paris → UTC for all 627 |
| `Comments.astro` | lazy-loaded below each post, serverURL from `PUBLIC_WALINE_SERVER_URL`, French, no emoji CDN / upload / search / page-view calls; hidden when the variable is empty. Build verified both ways; 0 broken links |
| Docs | `WALINE_SETUP.md` (deploy, settings table, import, 9 checks) |

## Findings that affect decisions
1. **Email on Workers is Resend, not SMTP.** The Worker README says "Configure Resend or provide a `services.notification` implementation"; `SMTP_*` is the Node-server path. You need a Resend account and a verified sender domain.
2. **Not documented for Workers** (to test on staging): `IPQPS`, `GRAVATAR_STR`/`AVATAR_PROXY`, closing registration, a word blocklist.
3. **Avatars**: the default calls a third party (libravatar) from every reader's browser. Your call (privacy vs. nicer avatars).
4. **41 posts have comments closed in WordPress, 20 of them with existing comments**: Waline will still show the form there. Options in `WALINE_SETUP.md`.
5. The import wipes existing comments, so the final delta at cutover is a full re-import.


---

# Phase 8 (Cloudflare configuration) and Phase 9 (verification) — 2026-12-06, awaiting the human

Nothing is deployed. `npm run build` produces a complete `dist/` (1,326 files, 18 MB: 599 pages, `_redirects`, `pagefind/`, `rss.xml`, `sitemap-index.xml`, `404.html`, old media). Docs written: `DEPLOY.md`, `CUTOVER.md`, `WALINE_SETUP.md`.

## Phase 9 results (numbers)
| Check | Result |
|---|---|
| Every `old_url` of `url-map.csv` (against local `wrangler dev`) | **2,534 / 2,534 OK**: 597 return 200, 1,933 return 301 to a URL that returns 200 (one hop), 4 return the agreed 410 |
| Internal links in `dist/` | **599 pages, 11,084 links, 0 broken** |
| Published WP posts = Markdown posts with `draft: false` | **454 = 454** |
| Categories (posts per category, category pages) | 11 with posts, **0 differences** with WP; 11 pages built |
| Per post: title, local date/time, slug, wpId | **454 / 454 identical** to WP |
| Word count within ±5% of WP text | 435 of 454. 19 outliers (`word-outliers.tsv`): 16 are Dotclear wiki-syntax posts (URLs counted as words in the source, now link targets), 3 are the posts whose Flash embed became a visible "[Contenu Flash externe, plus disponible]" line (`2007-07-25-423-thomas`, `2008-04-18-450-travel-iq-challenge`, `2008-07-28-super-comic-sans-ms`). No text lost |
| Comments | `comments-import.xml` = **627** = approved comments on published posts (1,261 − 634 not attached to a post: 622 duplicates, 12 spam). Waline key test: 222/222 posts |
| RSS | well-formed, 10 items, full content, 10 WordPress GUIDs |
| Sitemap | 597 URLs, all built, none redirected, no `/search/` or 404 |
| Basic HTML audit (`audit-lite.mjs`: lang, title, description, canonical/noindex, viewport, one `h1`, `alt` on images, OG) | OK on home, a post with image, a post with embed, category, author, page 2, search, 404. Fixed during the audit: the home page had no `h1` |
| Secrets / personal data in Git | none: `private/` is untracked, `git log -p` has no DB password, no commenter data (the only hits are code naming DB columns) |

**Not done: Lighthouse.** It needs a Chrome binary that this host does not have, and downloading one (about 150 MB) onto the production host seemed wrong without your OK. Run it from your machine against staging, or tell me to install it in user space.

## Sample of 20 posts for your visual comparison (seed 20261206)
Compare with the live site through the tunnel: `ssh -p 421 -L 4321:127.0.0.1:4321 apelletier@137.74.40.16`, then `http://localhost:4321` (the preview server is on 127.0.0.1:4321; it serves the current `dist/`, comments are hidden because no Waline URL is set).
1. `/2004-10-20-23-firefox-extensions-la-liste/`
2. `/2004-10-27-30-declare-hollywood-irrecevable-en-sa-constitution-de-partie-civile/`
3. `/2004-11-30-63-la-terre-vue-de-lespace/`
4. `/2005-01-04-86-pricenoia/`
5. `/2005-02-03-100-gmail-on-approche-de-la-fin-de-la-beta/`
6. `/2005-09-24-193-notre-internet/`
7. `/2005-10-23-206-intelligence-artificielle/`
8. `/2005-12-16-225-redaction-des-lois/`
9. `/2005-12-24-229-dadvsi-implosion-parlementaire/`
10. `/2006-01-04-235-blogtoutanticnet/`
11. `/2006-02-03-270-lintelligence-economique/`
12. `/2006-03-07-291-l-internet-equitable/`
13. `/2006-03-22-307-apple-reagit-au-projet-de-loi-dadvsi/`
14. `/2006-03-23-308-dadvsi-la-petition/`
15. `/2006-05-23-338-quand-segolene-et-nicolas-telechargent/`
16. `/2007-01-21-393-buzztrack-suivez-le-buzz/`
17. `/2007-07-05-421-double-zeugma/`
18. `/2008-03-21-446-jiwa-monte-le-volume/`
19. `/2008-08-31-qu-est-qu-internet/`
20. `/2009-04-10-depute-ump-404-not-found/`
(also in `migration/sample-20.txt`). Please check: text and paragraphs, images, links, code/embeds, French accents, categories at the bottom, the date shown.

## Decisions / open points
1. Lighthouse: install Chrome in user space here, or run it yourself on staging?
2. Waline decisions from Phase 7 (avatars, posts with closed comments, Resend account).
3. Phase 10 (staging) needs you: `DEPLOY.md` → `wrangler deploy --env staging`, then `check:urls` against `https://staging.toutantic.net` and the `WALINE_SETUP.md` §4 checks.

## Human decisions after Phase 9 (2026-12-06)
- Visual check of the 20 posts: all good. Lighthouse: the human runs it (staging). Push: approved.
- Comments: **no email notifications, no avatar service, comment form stays on posts closed in WordPress**. Applied: client `login: 'disable'`, optional email, avatars hidden and removed client-side; `WALINE_SETUP.md` and `CUTOVER.md` updated (Resend no longer needed; `DISABLE_AUTHOR_NOTIFY=true`).

## Hosting constraint found after Phase 9: DNS is at OVH (2026-12-06)
`toutantic.net` is managed at OVH. Cloudflare docs (read the same day): a Worker Custom Domain needs an active Cloudflare zone; CNAME-only setups are Business/Enterprise; subdomain delegation is Enterprise. Consequences, all applied in `DEPLOY.md`, `CUTOVER.md`, `WALINE_SETUP.md`, `wrangler.jsonc`:
- **Staging moves to `workers.dev`** (`blog-staging.<account>.workers.dev`, and a Waline staging Worker on `workers.dev`). Works now, no DNS change. `check-urls` sends a browser-like User-Agent because of Cloudflare's Browser Integrity Check.
- **Production needs a decision** (recommended: move the whole zone to Cloudflare, several days before the cutover; other options and risks in `DEPLOY.md`). Not decided yet.
- Production Worker has `workers_dev: false` so it is not reachable and indexable before the switch.

## DNS inventory for option A (2026-12-06, human chose option A)
`migration/scripts/dns-inventory.sh` (read-only `dig`; output in `private/inventory/dns-ovh.txt`) found: nameservers `ns10.ovh.net`/`dns10.ovh.net`; **DNSSEC enabled (DS + DNSKEY)**; MX = OVH mail (`mx1-3.mail.ovh.net`); apex A `213.186.33.5`; `www`, `blog`, `blogpro` → `137.74.40.16` (this VPS); `ftp` CNAME → apex; **two SPF TXT records** (OVH and Google: invalid, receivers may return a permanent error; not changed during the move); no DKIM/DMARC/SRV/CAA among 45 common names. Apache on the VPS also has a `shop.toutantic.net` PrestaShop vhost, but that name has no DNS record. `DEPLOY.md` now has the concrete 8-step move (export zone, add to Cloudflare as DNS-only, **disable DNSSEC first**, change nameservers, before/after diff, optional DNSSEC re-enable).
