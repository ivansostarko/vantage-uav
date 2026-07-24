# Deployment

Target: **Cloudflare Workers** + **D1** + Workers Assets, custom domain `uav.sostarko.me`.

## One-time setup
```bash
git clone https://github.com/ivansostarko/vantage-uav && cd vantage-uav
make setup                     # npm install, .env from template
# edit .env → CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN
make secret                    # generate AUTH_SECRET → paste into .env
npx wrangler login             # or export CLOUDFLARE_API_TOKEN
make db-create                 # creates D1 db → paste database_id into wrangler.toml + .env
npx wrangler secret put AUTH_SECRET
```
Domain: add `sostarko.me` as a zone in the Cloudflare dashboard; the
`[[routes]] custom_domain` entry in `wrangler.toml` binds `uav.sostarko.me` on first deploy.

## Local development
```bash
make db-migrate && make db-seed   # local D1 (.wrangler/)
make dev                          # http://localhost:8787
```

## Ship it
```bash
make deploy        # checks + wrangler deploy (schema unchanged)
make deploy-full   # remote migrations + seeds + deploy (after schema/content changes)
make tail          # stream production logs
```

## Checklist per release
1. `make check` green.
2. New migrations? → `deploy-full`, otherwise `deploy`.
3. Fleet/mission/track edits mirrored in `public/js/drones/catalog.js`.
4. Smoke-test https://uav.sostarko.me — login, launch, one race gate, arena join.

## Costs
Free tier covers a lot: Workers 100k req/day, D1 5 GB, Durable Objects billed per active-time —
hibernated arena rooms while nobody flies cost nothing.
