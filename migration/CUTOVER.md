# Cutover checklist (human-led)

Do this only after Phase 10 (staging) is signed off. Everything marked **[you]** is yours; the scripts are in `migration/scripts/`.

## T-1 day
- [ ] Staging: `npm run check:urls -- https://staging.toutantic.net` has **0 failures** (rewrite `old_url`s to the staging host), the 20 posts in `sample-20.txt` compared visually, comments tested end to end (`WALINE_SETUP.md` §4), mobile checked.
- [ ] Lower the TTL of the `blog.toutantic.net` DNS record (e.g. 300 s) **[you]**. Confirm the zone is on Cloudflare.
- [ ] Have the Turnstile and Akismet keys ready for the production Waline (no email service: notifications are off by decision).

## Cutover day
1. **Close comments in WordPress** (Settings → Discussion) **[you]**.
2. **Final delta**: re-export, then rebuild. The Waline import wipes existing comments, so import a *full* fresh export:
   ```
   node migration/scripts/export-wxr.mjs ../private          # posts + approved comments (SELECT only)
   migration/scripts/convert.sh ../private <tmp> . /var/www/blog
   node migration/scripts/cleanup.mjs src/content/blog ../private/inventory/permalinks.tsv migration
   node migration/scripts/build-comments-import.mjs ../private/comments-approved.xml ../private/comments-import.xml
   npm run redirects && node --test migration/tests/comment-key.test.ts && node migration/scripts/verify.mjs ../private .
   ```
   Re-check: a **new post** must be reviewed (description generated, images), and new comments must appear in `comments-import.xml` (the count is no longer 627: update the expectation in `verify.mjs` and the test).
3. **Production Waline**: deploy the starter on `blogcomments.toutantic.net`, set the variables (`WALINE_SETUP.md` §2 with the production domains), register your admin account, then import `comments-import.xml` **[you]**. Check the count.
4. **Deploy the site Worker**: production build and `npx wrangler deploy` (`DEPLOY.md`). Test on the `*.workers.dev` URL or a temporary route before the switch.
5. **Attach `blog.toutantic.net`** to the Worker as a custom domain (Cloudflare-managed DNS) **[you]**. This replaces the DNS record that points to the old server.
6. **Immediately run** `npm run check:urls -- https://blog.toutantic.net --concurrency=2` (the Worker serves the site now: this is not a crawl of WordPress) and `npm run check:links`. Open the home page, 3 posts, `/search/`, `/rss.xml`, a `/?p=` URL, and post a test comment.
7. **Search Console / sitemap**: submit `https://blog.toutantic.net/sitemap-index.xml` **[you]**. Re-point feed subscribers: `/feed/` already redirects to `/rss.xml` and the item GUIDs are unchanged.
8. **Monitor for 2 weeks**: Cloudflare zone analytics for 404 on navigation requests (they are served by the assets layer, so *Workers Logs will not show them*). Add redirects with `npm run redirects` (edit `migration/scripts/build-redirects.mjs`) and redeploy. Check the Worker request count stays low.
9. **WordPress**: keep it **offline but archived** for at least 30 days: files (`/var/www/blog`), a DB dump (`mysqldump`), and `private/` (exports, logs). Do not delete the `blog` DB user before the dump exists.

## Rollback
Detach the custom domain from the Worker and restore the previous DNS record (low TTL: minutes). WordPress is unchanged until step 9, so rollback needs no restore. Comments written on Waline after the switch would then be lost for WordPress, so decide within the first hours.

## After cutover
Replace sections 3–6 and 9 of `plan.md` with the writing rules of its section 10. Delete the Cloudflare DB credentials given for this migration and rotate the `blog` DB password (it was shared in a chat and has write grants).
