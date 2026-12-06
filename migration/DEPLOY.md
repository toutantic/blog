# Deploy instructions (human-run — nothing has been deployed)

Prerequisites: a Cloudflare account, Node ≥ 22 and `npm ci` in `site/`, `npx wrangler login`. **The DNS of `toutantic.net` is managed at OVH, not at Cloudflare**: read the next section before planning the production domain.

## DNS at OVH: what is possible (Cloudflare docs read 2026-12-06)
| Fact | Doc wording / status |
|---|---|
| A Worker **Custom Domain** needs the zone on Cloudflare | "To add a Custom Domain, you must have: 1. An active Cloudflare zone." Also: "You cannot create a Custom Domain on a hostname with an existing CNAME DNS record or on a zone you do not own." |
| CNAME-only (partial) setup, DNS stays at OVH | "only available to customers on a Business or Enterprise plan". The docs are **silent** on whether a Worker Custom Domain works on such a zone |
| Delegating only `blog.toutantic.net` to Cloudflare (subdomain zone) | documented as an **Enterprise** feature; **not documented** for a parent domain that is not on Cloudflare |
| Moving the whole zone (nameservers at OVH changed to Cloudflare) | "primary (full) setup … is the only one available for Free or Pro plans": the only Free way to get a custom domain on a Worker |
| Cloudflare Pages with a subdomain CNAME at an external DNS | "If you deploy to a subdomain, it is not necessary for your site to be a Cloudflare zone", but Free-plan availability is not stated, and this project is built as a Worker (the redirect Worker, `run_worker_first`) so it would need a redesign |
| `workers.dev` | works with no zone: `https://<worker>.<account-subdomain>.workers.dev`; docs recommend a custom domain for production; "Browser Integrity Check" applies (bare clients can get error 1010) |

### Options for `blog.toutantic.net` (decision needed from the human)
| | A. Move the whole `toutantic.net` zone to Cloudflare (Free) | B. Business plan, CNAME setup | C. Stay at OVH, redesign for Pages |
|---|---|---|---|
| Result | Worker Custom Domain `blog.toutantic.net`, as designed | probably works but **unverified** by the docs | `CNAME blog → <project>.pages.dev` at OVH |
| Cost / risk | free; **every record of the domain moves** (mail MX/SPF/DKIM, other subdomains, the shop): mistakes break mail | paid plan | redirect Worker rewritten as a Pages Function; Free availability unconfirmed |
| Work | dashboard + OVH nameservers (see below) | dashboard | code changes, new tests |
| **Recommendation** | **yes, if you accept moving the domain** (do it days before the cutover, see `CUTOVER.md`) | only if A is refused | last resort |

**Option A (chosen by the human, 2026-12-06) — what the zone looks like today** (`dns-inventory.sh`, read with `dig` on 2026-12-06; the full zone must come from the OVH export, DNS cannot list names):
| Name | Type | Value | Note |
|---|---|---|---|
| `toutantic.net` | NS | `ns10.ovh.net`, `dns10.ovh.net` | to be replaced by Cloudflare's two nameservers |
| `toutantic.net` | **DS** (+ DNSKEY) | `40874 8 2 …` | **DNSSEC is ON** |
| `toutantic.net` | A | `213.186.33.5` | OVH hosting (the apex does not answer HTTPS from here) |
| `toutantic.net` | MX | `1 mx1.mail.ovh.net`, `5 mx2.mail.ovh.net`, `100 mx3.mail.ovh.net` | **mail is in use: copy exactly** |
| `toutantic.net` | TXT | `v=spf1 include:mx.ovh.com -all`, `v=spf1 include:_spf.google.com -all`, `1|www.toutantic.net` | two SPF records (invalid per RFC 7208: receivers may return a permanent error). `1|www…` is an OVH marker: keep |
| `www`, `blog`, `blogpro` | A | `137.74.40.16` (this VPS) | **DNS only, never proxied**: Apache here serves `blog`, `blogpro` and a PrestaShop vhost |
| `ftp` | CNAME | `toutantic.net.` | |
| `shop` | — | no DNS record | an Apache vhost `shop.toutantic.net` exists on the VPS but the name does not resolve today |
No DKIM, DMARC, SRV or CAA records were found among 45 common names, but only the OVH export is authoritative: check it for any name I could not guess.

**Option A, step by step** (human; start about a week before the cutover):
1. **Export the OVH zone** (Web Cloud → Domains → `toutantic.net` → DNS zone → *Export in text*). Keep it. Run `migration/scripts/dns-inventory.sh toutantic.net <file>` now and keep the file as the "before" snapshot (the repo's copy is in `private/inventory/dns-ovh.txt`).
2. **Add the site in Cloudflare** (Free plan). Review the scanned records **line by line against the OVH export**: every row of the table above must exist, **all set to "DNS only" (grey cloud)**, including the three `A` records to `137.74.40.16`. The MX targets must be exactly the three OVH ones. Do not "fix" the two SPF records during the move (change only one thing at a time; merging them is a separate, recommended clean-up: `v=spf1 include:mx.ovh.com include:_spf.google.com -all` if both OVH and Google send your mail).
3. **Disable DNSSEC at OVH** (domain → DNSSEC tab) **before** changing the nameservers, otherwise validating resolvers will treat the domain as broken once the new nameservers do not publish the old keys. Wait until `dig +short DS toutantic.net` returns nothing (allow the DS record's TTL, usually a few hours; do not proceed earlier).
4. **Change the nameservers at OVH** (domain → DNS servers → *Use custom DNS servers*) to the two Cloudflare names. Wait until Cloudflare shows the zone *Active* and `dig +short NS toutantic.net @1.1.1.1` shows them.
5. **Verify nothing changed**: re-run `dns-inventory.sh toutantic.net <after-file>` and `diff` it with the "before" file (only the NS/SOA/DS/DNSKEY lines may differ). Send and receive a test mail on every mailbox, load `https://blogpro.toutantic.net/`, `https://blog.toutantic.net/` (still WordPress), and any other site of the domain.
6. **Re-enable DNSSEC (optional)**: turn it on in Cloudflare (DNS → Settings), then add the DS record Cloudflare displays at OVH. Skip it if you do not want it: the domain works without DNSSEC.
7. **At the cutover** (`CUTOVER.md` step 5): delete the `blog` A record and attach the Worker Custom Domain. The docs only forbid an existing *CNAME*; for an A record they are silent, so delete it first if the dashboard refuses. Keep `www`, `blogpro` and the mail records untouched.
8. Lower the TTL of the `blog` record to 300 s at least a day before step 7.

Risks to remember: (a) mail breaks if an MX/TXT record is missing or if DNSSEC is left on during the nameserver change; (b) a proxied (orange cloud) record in front of `blogpro` or the VPS would change how those sites behave: keep them grey; (c) Cloudflare's first-year behaviour for apex `A 213.186.33.5` is the same as at OVH as long as it stays DNS only.

## What is deployed
One Worker with static assets (`wrangler.jsonc`): `dist/` is the site, `worker/index.ts` is the redirect Worker. `assets.run_worker_first` is **only** `/`, `/index.php`, `/wp-login.php`, `/xmlrpc.php`, `/wp-admin/*`. **Never** set it to `true` or `/*` (every page view would be billed and could return 429 on the Free plan). `compatibility_date` 2026-12-06 (≥ 2025-04-01, so a navigation request that matches no asset gets the 404 page without invoking the Worker).

## Build variables (set at build time)
| Variable | Staging | Production |
|---|---|---|
| `PUBLIC_WALINE_SERVER_URL` | the staging Waline `workers.dev` URL | `https://blogcomments.toutantic.net` |
| `PUBLIC_CF_BEACON_TOKEN` | empty | token from Cloudflare Web Analytics (not committed) |

## Staging (on `workers.dev`, works with DNS at OVH)
```
cd site
PUBLIC_WALINE_SERVER_URL=https://<waline-staging>.<account-subdomain>.workers.dev npm run build:staging
npx wrangler deploy --env staging        # Worker `blog-staging`, URL https://blog-staging.<account-subdomain>.workers.dev
```
- `build:staging` = `astro build` + Pagefind + `dist/_headers` (`X-Robots-Tag: noindex`) + a Disallow-all `robots.txt`. The staging Worker also adds `X-Robots-Tag: noindex` itself (`NOINDEX=1` var), because `_headers` is not applied to Worker-generated responses.
- `wrangler.jsonc` sets `workers_dev: true` for `env.staging` and `workers_dev: false` for production (production must not be reachable and indexable on `workers.dev` before the switch).
- The Waline staging Worker is also on `workers.dev` (name it e.g. `waline-staging`). The previous plan used two subdomains of `toutantic.net` for the login cookie; it is not needed any more, because visitor login is disabled and the admin signs in on the Waline domain itself.
- If the zone later becomes active on Cloudflare, you can switch staging to `staging.toutantic.net`: uncomment the `routes` block in `wrangler.jsonc` (`env.staging`).
- Test commands: `npm run check:urls -- https://blog-staging.<account-subdomain>.workers.dev --concurrency=4` (the script sends a browser-like User-Agent because of Browser Integrity Check). Old URLs in `url-map.csv` are relative, so they work against any host.

## Production
```
cd site
PUBLIC_WALINE_SERVER_URL=https://blogcomments.toutantic.net PUBLIC_CF_BEACON_TOKEN=<token> npm run build
npx wrangler deploy
```
The production Worker has **no public URL** (`workers_dev: false`) until a custom domain is attached. `blog.toutantic.net` is **not** in `wrangler.jsonc` on purpose and **requires the zone to be active on Cloudflare** (option A above): attach it in the dashboard (Worker → Settings → Domains & Routes → Add → Custom domain) at the cutover step (see `CUTOVER.md`), or add `"routes": [{ "pattern": "blog.toutantic.net", "custom_domain": true }]` to `wrangler.jsonc` and redeploy. Alternative: Workers Builds from Git (build command `npm run build`, deploy command `npx wrangler deploy`, build variables above); then the push to `main` publishes.

## Local test (loopback only)
```
npm run build
npx wrangler dev --ip 127.0.0.1 --port 8787     # stop it before rebuilding: the build rewrites dist/ and hangs while wrangler watches it
npm run check:urls -- http://127.0.0.1:8787     # 2,534 URLs from migration/url-map.csv
npm run check:links                              # internal links in dist/
node migration/scripts/verify.mjs ../private .   # counts, titles, dates, comments, RSS, sitemap
```

## Regenerating generated files
- Redirects and Worker data: `npm run redirects` (reads `../private/inventory`; writes `public/_redirects`, `worker/data.json`, `migration/url-map.csv`).
- Content: `migration/scripts/convert.sh <private> <tmp> <site> /var/www/blog` then `node migration/scripts/cleanup.mjs src/content/blog ../private/inventory/permalinks.tsv migration`.

## Things to confirm on staging (undocumented by Cloudflare)
- `_redirects` matching of `/feed` vs `/feed/` and of `/2005/*` splats (local `wrangler dev` passes all 2,534 checks; the production edge may differ): run `npm run check:urls -- https://blog-staging.<account-subdomain>.workers.dev` and read every failure.
