# Deploy instructions (human-run — nothing has been deployed)

Prerequisites: a Cloudflare account with `toutantic.net` as a zone (Cloudflare-managed DNS), Node ≥ 22 and `npm ci` in `site/`, `npx wrangler login`.

## What is deployed
One Worker with static assets (`wrangler.jsonc`): `dist/` is the site, `worker/index.ts` is the redirect Worker. `assets.run_worker_first` is **only** `/`, `/index.php`, `/wp-login.php`, `/xmlrpc.php`, `/wp-admin/*`. **Never** set it to `true` or `/*` (every page view would be billed and could return 429 on the Free plan). `compatibility_date` 2026-12-06 (≥ 2025-04-01, so a navigation request that matches no asset gets the 404 page without invoking the Worker).

## Build variables (set at build time)
| Variable | Staging | Production |
|---|---|---|
| `PUBLIC_WALINE_SERVER_URL` | `https://blogcomments-staging.toutantic.net` | `https://blogcomments.toutantic.net` |
| `PUBLIC_CF_BEACON_TOKEN` | empty | token from Cloudflare Web Analytics (not committed) |

## Staging (`staging.toutantic.net`)
```
cd site
PUBLIC_WALINE_SERVER_URL=https://blogcomments-staging.toutantic.net npm run build:staging
npx wrangler deploy --env staging
```
- `build:staging` = `astro build` + Pagefind + `dist/_headers` (`X-Robots-Tag: noindex`) + a Disallow-all `robots.txt`. The staging Worker also adds `X-Robots-Tag: noindex` itself (`NOINDEX=1` var), because `_headers` is not applied to Worker-generated responses.
- The route `staging.toutantic.net` (custom domain) is declared in `wrangler.jsonc` under `env.staging.routes`. Use a custom domain, not `*.workers.dev`, so the site and `blogcomments-staging.toutantic.net` share a registrable domain (Waline login).
- The production build must **not** contain `_headers`/Disallow: never use `build:staging` for production.

## Production
```
cd site
PUBLIC_WALINE_SERVER_URL=https://blogcomments.toutantic.net PUBLIC_CF_BEACON_TOKEN=<token> npm run build
npx wrangler deploy
```
The production custom domain `blog.toutantic.net` is **not** in `wrangler.jsonc` on purpose: attach it in the dashboard (Worker → Settings → Domains & Routes → Add → Custom domain) at the cutover step (see `CUTOVER.md`). Alternative: Workers Builds from Git (build command `npm run build`, deploy command `npx wrangler deploy`, build variables above); then the push to `main` publishes.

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
- `_redirects` matching of `/feed` vs `/feed/` and of `/2005/*` splats (local `wrangler dev` passes all 2,534 checks; the production edge may differ): run `npm run check:urls -- https://staging.toutantic.net` and read every failure.
