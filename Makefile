# Bullman Support Agent — commandes de l'équipe (voir README.md et TEAM.md)
SHELL := /bin/bash
DC := docker compose
ODOO_SHELL := $(DC) exec -T odoo /entrypoint.sh odoo shell -d bullman --no-http

.PHONY: help up down tunnel odoo-init seed api-key odoo-test workflows import test test-js test-sql test-sim scan reset logs

help: ## Affiche cette aide
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

up: ## (R1) Démarre PostgreSQL, Odoo et n8n
	@test -f .env || (echo "Copiez d'abord .env.example en .env et remplissez-le" && exit 1)
	$(DC) up -d db odoo n8n

down: ## Arrête tout (les données sont conservées)
	$(DC) down

tunnel: ## (R2) Démarre le tunnel ngrok vers n8n (domaine de dev fixe)
	@set -a; source .env; set +a; test -n "$$NGROK_AUTHTOKEN" -a -n "$$NGROK_DOMAIN" || (echo "Remplir NGROK_AUTHTOKEN et NGROK_DOMAIN dans .env" && exit 1)
	$(DC) --profile tunnel up -d ngrok

odoo-init: ## (R1) Crée la base Odoo « bullman » avec Ventes, Inventaire, Livraison et le module bullman_support
	$(DC) up -d db
	$(DC) stop odoo || true
	$(DC) run --rm odoo odoo -d bullman -i sale_management,bullman_support --stop-after-init
	$(DC) up -d odoo

seed: ## (R1) Crée les 10 commandes fictives et l'utilisateur technique
	$(ODOO_SHELL) < scripts/seed_odoo.py

api-key: ## (R1) Affiche UNE fois une clé API Odoo LECTURE SEULE (à coller dans n8n, nulle part ailleurs)
	@$(ODOO_SHELL) < scripts/odoo_api_key.py 2>/dev/null | grep -A3 "CLÉ API"

odoo-test: ## (R1) Tests unitaires du module Odoo (base jetable bullman_test)
	$(DC) run --rm odoo odoo -d bullman_test -i sale_management,bullman_support --test-tags /bullman_support --stop-after-init

workflows: ## (R2) Régénère n8n/workflows/*.json depuis le code
	python3 n8n/build_workflows.py

import: workflows ## (R2) Importe les workflows dans n8n en les reliant aux Credentials existants
	bash scripts/n8n_import.sh

test: test-js test-sql ## Tous les tests rapides (JS + SQL)

test-js: ## (R3/R4/R2/R5) Tests JavaScript (aucun réseau, aucun quota)
	node --test tests/js/*.test.js

test-sql: ## (R3) Tests SQL de la base agent (base jetable agent_test)
	$(DC) exec -T db psql -U postgres -q -c "DROP DATABASE IF EXISTS agent_test" -c "CREATE DATABASE agent_test"
	$(DC) exec -T db psql -U postgres -d agent_test -q -v ON_ERROR_STOP=1 -f /schema/agent_schema.sql
	$(DC) exec -T db psql -U postgres -d agent_test -v ON_ERROR_STOP=1 < tests/sql/test_agent_schema.sql

test-sim: ## (R5) Rejoue T1…T18 / H1…H5 sur les workflows exportés (vrai Odoo, vraie base) : ODOO_TEST_KEY=ro_... make test-sim
	@test -n "$$ODOO_TEST_KEY" || (echo "Définir ODOO_TEST_KEY (clé lecture seule de make api-key)" && exit 1)
	set -a; source .env; set +a; PGHOST=localhost PGPORT=5433 PGUSER=postgres PGPASSWORD=$$POSTGRES_SUPERUSER_PASSWORD \
	  ODOO_TEST_URL=http://localhost:8069 node --test tests/integration/scenarios.test.js

scan: ## (R5) Recherche de secrets et de données personnelles avant chaque push
	bash scripts/scan_secrets.sh

logs: ## Journaux n8n et Odoo
	$(DC) logs -f --tail=100 n8n odoo

reset: ## SUPPRIME toutes les données locales (bases, n8n) après confirmation
	@read -p "Supprimer TOUTES les données locales (Odoo, n8n, agent) ? Tapez OUI : " r && [ "$$r" = "OUI" ] && $(DC) down -v || echo "Annulé."
