# ══════════════════════════════════════════════════════════════════
#  VANTAGE UAV · project control                 https://uav.sostarko.me
#  Run `make` (or `make help`) for the menu.
# ══════════════════════════════════════════════════════════════════
SHELL := /bin/bash
-include .env
export

DB      ?= $(or $(D1_DATABASE_NAME),vantage_uav)
WRANGLER = npx wrangler

.DEFAULT_GOAL := help

## ── General ──────────────────────────────────────────────────────
help: ## Show this menu
	@echo ""
	@echo "  ┌─────────────────────────────────────────────────┐"
	@echo "  │   V A N T A G E   U A V   ·   c o n t r o l     │"
	@echo "  └─────────────────────────────────────────────────┘"
	@grep -E '^## ' $(MAKEFILE_LIST) | sed 's/^## /\n  /'
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | \
	  awk 'BEGIN{FS=":.*?## "}{printf "    \033[36m%-18s\033[0m %s\n",$$1,$$2}'
	@echo ""

setup: ## Install dependencies + create .env/.dev.vars from templates
	npm install
	@test -f .env || cp .env.example .env
	@bash scripts/sync-dev-vars.sh
	@echo "✔ setup complete — edit .env, then: make db-create db-migrate db-seed dev"

secret: ## Generate a strong AUTH_SECRET and print it
	@openssl rand -hex 32

check: ## Syntax-check all worker + client JavaScript
	bash scripts/check.sh

## ── Development ──────────────────────────────────────────────────
dev: ## Run local dev server (Workers + local D1) at http://localhost:8787
	@bash scripts/sync-dev-vars.sh
	$(WRANGLER) dev

tail: ## Stream production logs
	$(WRANGLER) tail

## ── Database (Cloudflare D1) ─────────────────────────────────────
db-create: ## Create the D1 database (paste returned id into wrangler.toml + .env)
	$(WRANGLER) d1 create $(DB)

db-migrate: ## Apply migrations to LOCAL D1
	bash scripts/db-migrate.sh local

db-migrate-remote: ## Apply migrations to PRODUCTION D1
	bash scripts/db-migrate.sh remote

db-seed: ## Load seed data into LOCAL D1
	bash scripts/db-seed.sh local

db-seed-remote: ## Load seed data into PRODUCTION D1
	bash scripts/db-seed.sh remote

db-reset: ## Drop + recreate LOCAL schema and reseed
	bash scripts/db-reset.sh

db-shell: ## Open a SQL prompt against LOCAL D1 (usage: make db-shell Q="SELECT ...")
	$(WRANGLER) d1 execute $(DB) --local --command "$(Q)"

## ── Release ──────────────────────────────────────────────────────
build: check ## Validate the project (static client needs no bundling)
	@echo "✔ build validated — client is buildless ES modules"

deploy: build ## Deploy Worker + assets to Cloudflare (uav.sostarko.me)
	$(WRANGLER) deploy
	@echo "✔ deployed → https://uav.sostarko.me"

deploy-full: build db-migrate-remote db-seed-remote deploy ## Migrate + seed prod DB, then deploy

release: ## Tag and push a release (usage: make release V=2.1.0)
	git tag -a v$(V) -m "release v$(V)" && git push origin v$(V)

.PHONY: help setup secret check dev tail db-create db-migrate db-migrate-remote \
        db-seed db-seed-remote db-reset db-shell build deploy deploy-full release
