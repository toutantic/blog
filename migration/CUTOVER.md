# Cutover checklist (human-led)

Do this only after Phase 10 (staging) is signed off. Everything marked **[you]** is yours; the scripts are in `migration/scripts/`.

## T-1 day
- [ ] Staging: `npm run check:urls -- https://blog-staging.<account-subdomain>.workers.dev` has **0 failures**, the 20 posts in `sample-20.txt` compared visually, comments tested end to end (`WALINE_SETUP.md` §4), mobile checked.
- [ ] **DNS is at OVH; option A is chosen** (move the zone to Cloudflare). Do the 8 steps of `DEPLOY.md` **at least several days before the cutover** (DNSSEC off first, records copied as DNS-only, before/after `dns-inventory.sh` diff, mail tested), with `blog` still pointing to the old server. Lower the TTL of the `blog.toutantic.net` record to 300 s **at least a day before** the cutover (at OVH or Cloudflare, wherever the zone is then) **[you]**.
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
4. **Deploy the site Worker**: production build and `npx wrangler deploy` (`DEPLOY.md`). The production Worker has no `workers.dev` URL on purpose: test the same build on staging (`workers.dev`) before, then check production right after step 5.
5. **Attach `blog.toutantic.net`** to the Worker as a custom domain **[you]** (needs the zone active on Cloudflare): delete the `blog` A/AAAA record that points to the old server, then add the Custom Domain (the docs forbid it on a hostname with an existing CNAME and are silent on A records: if the dashboard refuses, the record must be removed first). Same for `blogcomments.toutantic.net` on the Waline Worker. Then re-deploy once with `workers_dev` left `false`.
6. **Immediately run** `npm run check:urls -- https://blog.toutantic.net --concurrency=2` (the Worker serves the site now: this is not a crawl of WordPress) and `npm run check:links`. Open the home page, 3 posts, `/search/`, `/rss.xml`, a `/?p=` URL, and post a test comment.
7. **Search Console / sitemap**: submit `https://blog.toutantic.net/sitemap-index.xml` **[you]**. Re-point feed subscribers: `/feed/` already redirects to `/rss.xml` and the item GUIDs are unchanged.
8. **Monitor for 2 weeks**: Cloudflare zone analytics for 404 on navigation requests (they are served by the assets layer, so *Workers Logs will not show them*). Add redirects with `npm run redirects` (edit `migration/scripts/build-redirects.mjs`) and redeploy. Check the Worker request count stays low.
9. **WordPress**: keep it **offline but archived** for at least 30 days: files (`/var/www/blog`), a DB dump (`mysqldump`), and `private/` (exports, logs). Do not delete the `blog` DB user before the dump exists.

## Rollback
Detach the custom domain from the Worker and re-create the previous `blog` A/AAAA record (Cloudflare DNS, or at OVH if the zone was not moved; keep the old values written down before step 5; low TTL: minutes). Keep the old server serving WordPress until step 9. WordPress is unchanged until step 9, so rollback needs no restore. Comments written on Waline after the switch would then be lost for WordPress, so decide within the first hours.

## After cutover
Replace sections 3–6 and 9 of `plan.md` with the writing rules of its section 10. Delete the Cloudflare DB credentials given for this migration and rotate the `blog` DB password (it was shared in a chat and has write grants).
