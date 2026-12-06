# Waline setup (comments) — for the human

Status: **pilot**. The Waline Workers starter (`walinejs/cloudflare-starter`, `@waline/worker` 0.1.0) is new. I have not deployed or imported anything. Sources: the Waline docs, the starter README and the `@waline/worker` README, read on 2026-12-06. Where the docs are silent this file says so: those points must be tested on staging.

## What the site already does
- `src/components/Comments.astro` loads `@waline/client` lazily when the section scrolls into view. It renders only if `PUBLIC_WALINE_SERVER_URL` is set at build time (`https://blogcomments-staging.toutantic.net` for staging, `https://blogcomments.toutantic.net` for production).
- The client sets no third-party calls: emoji (unpkg), image upload, search, reactions and page-view counter are off. **Avatars are chosen by the server**, see `GRAVATAR_STR` below.
- **Page key.** Each comment is stored under a key (`url`). The importer stores `new URL(<item link>).pathname` of the WXR, e.g. `/2005-12-16-224-pedophilie-…/`: origin stripped, query and hash dropped, **trailing slash kept**, no lowercasing, no decoding. The server does **no normalisation** (exact string match). `src/lib/comment-key.ts` (`commentKey(post)`) reproduces this from the front matter (`legacyUrl` for migrated posts, `/<slug>/` for new ones), never from the browser URL. `migration/tests/comment-key.test.ts` checks it against all 222 items of `comments-import.xml` (`node --test migration/tests/comment-key.test.ts`, 3 tests pass).
- `private/comments-import.xml`: **627 approved `comment` items on 222 posts**, 0 threaded. Differences from `comments-approved.xml`: only `comment_date_gmt` was converted from Paris local time to true UTC (the importer reads it as UTC; same issue as post dates). Rebuild with `node migration/scripts/build-comments-import.mjs ../private/comments-approved.xml ../private/comments-import.xml`. It holds emails and IPs: keep it out of Git (it is in `private/`).

## 1. Deploy the starter on staging
1. Create the Worker from https://deploy.workers.cloudflare.com/?url=https://github.com/walinejs/cloudflare-starter (or fork the repo and use Workers Builds). Let Cloudflare create the D1 database. Keep the deploy command `npm run deploy` (it runs `wrangler d1 migrations apply DB --remote` before `wrangler deploy`).
2. Secret `JWT_TOKEN`: random, at least 32 characters; the Worker answers 503 without it. Keep the same value on every upgrade.
3. Attach the custom domain `blogcomments-staging.toutantic.net` to that Worker. The site staging is on `staging.toutantic.net`, same registrable domain, so the Waline login cookie works in the test.
4. Open `https://blogcomments-staging.toutantic.net/ui/` and register: **the first account becomes the administrator**. Register your own account before anything is public.
5. Rebuild the site with `PUBLIC_WALINE_SERVER_URL=https://blogcomments-staging.toutantic.net npm run build:staging` and deploy it to staging.

## 2. Settings to apply
Names from the `@waline/worker` README (Workers) and the Node env reference. The docs do not say where non-secret values go for the starter (its `wrangler.toml` has no `[vars]`): use the Cloudflare dashboard (Worker → Settings → Variables) or add a `[vars]` block to your fork. Put secrets with `wrangler secret put NAME`.
| Need | Variable | Note |
|---|---|---|
| Review mode: every comment waits for approval | `COMMENT_AUDIT=true` | listed as a Worker binding |
| Allowed origins (CORS) | `SECURE_DOMAINS=staging.toutantic.net,blogcomments-staging.toutantic.net` (production: `blog.toutantic.net,blogcomments.toutantic.net`) | the docs say to list both the site and the Waline server |
| Site | `SITE_NAME=Toutantic`, `SITE_URL=https://blog.toutantic.net` | |
| Spam filter | `AKISMET_KEY=<your key>` | the Node docs say Akismet is on by default with a shared key, the Worker README says to set the key to enable it: set your own key explicitly |
| Captcha | `TURNSTILE_KEY`, `TURNSTILE_SECRET` | create a Turnstile widget for the two domains |
| Email notifications | **`RESEND_API_KEY` (secret)** + `SENDER_EMAIL` (a sender verified in Resend), optional `SENDER_NAME`; `AUTHOR_EMAIL=<your address>` to be notified of new comments | **SMTP is not the documented path on Workers** (`SMTP_*` is Node-server only; the docs are silent on TCP sockets). The README says "Configure Resend or provide a `services.notification` implementation" |
| Sign-up verification and password reset links | `SERVER_URL=https://blogcomments-staging.toutantic.net` | |
| Avatars | `GRAVATAR_STR` (Node default is libravatar) | **Privacy decision for you:** with the default, every reader's browser requests avatar images from a third party. The README says Workers should use `services.avatar`; whether `GRAVATAR_STR`/`AVATAR_PROXY` work on Workers is undocumented |
| Rate limit | `IPQPS` | not documented for Workers: test |
| Blocklist of words | none documented | rely on Akismet and review mode |
| Close registration | none documented | see Open points |

## 3. Import the comments (staging first)
The importer is in the Waline admin UI (`/ui/` → Management → Migration → WordPress); there is no CLI.
- **It is destructive**: it downloads a JSON backup, then **deletes the existing comments** and posts the new ones one request at a time. Import only into an empty or throw-away instance, and re-importing wipes any comment written since.
- Choose `private/comments-import.xml`. Only items of type `comment` are kept (pingbacks and trackbacks are dropped), status `1` becomes *approved*. Expected result: **627 comments**.
- Do not import into production until the human has done the staging checks below.

## 4. Checks before production
1. **Import**: admin shows 627 comments, 0 waiting, 0 spam.
2. **Spot-check 20 posts** (list in `REPORT.md`, Phase 9): each shows the same comments as the WordPress page (count, author, date, order). Dates are shown in your browser's zone: compare with the WP page.
3. **Threading**: write a comment, reply to it, check the reply is nested.
4. **Spam handling**: post an obvious spam text and a link-heavy comment: with Akismet and review mode it must not appear publicly. Check what the admin sees.
5. **Email notifications**: new comment → you receive a mail (Resend); reply → the commenter receives one. Check sender, spam folder, and a link in the mail pointing to the right site.
6. **Captcha** (Turnstile) shows and blocks a script-less submit.
7. **Login**: register a second test user in a private window on `staging.toutantic.net`; check the cookie works across the two staging domains.
8. **Closed comments**: see below.
9. **No third-party calls**: open the browser network tab on a post: only `staging.toutantic.net` and `blogcomments-staging.toutantic.net` (plus avatars if you kept the default).

## Open points / risks
- **Comments closed in WordPress**: 41 published posts have comments closed (`migration/closed-comment-posts.txt`); 25 *with* existing comments need to keep displaying them. Waline has no per-page switch I could find, so after migration those posts will show the comment form. Options: accept it, or hide the form for those slugs (I can add a `commentsClosed` front-matter flag and a CSS rule). Your decision.
- **Registration cannot be closed** as far as the docs say. With `COMMENT_AUDIT=true` nothing is published without your approval, which limits the impact.
- **Email on Workers** (Resend) and **Akismet/Turnstile on Workers** are the likeliest failure points. Per the plan: if they do not work on staging, stop and report; Garrul is the fallback.
- **Importer details I could not verify**: size limits (none found), the code that rebuilds parent links (`relationships.js`, not read; irrelevant here as no comment is threaded), and a possible crash if a comment has no date at all (all 627 have one).
- The importer deletes comments on every run: the cutover's "final delta" (CUTOVER.md) means re-importing a fresh full export, not appending.
