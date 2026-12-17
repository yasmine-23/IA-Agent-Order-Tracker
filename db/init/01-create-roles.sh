#!/bin/bash
# Exécuté UNE SEULE FOIS, au premier démarrage du conteneur PostgreSQL.
# Crée un rôle par service (moindre privilège) et les bases n8n et agent.
# Propriétaire : R1 (rôles) / R3 (schéma agent)
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username postgres --dbname postgres \
  -v odoo_pw="$ODOO_DB_PASSWORD" -v n8n_pw="$N8N_DB_PASSWORD" -v agent_pw="$AGENT_DB_PASSWORD" <<'SQL'
-- Odoo crée sa propre base : il a besoin de CREATEDB, mais pas de SUPERUSER
CREATE ROLE odoo LOGIN CREATEDB PASSWORD :'odoo_pw';  -- scan:ok (variable psql lue dans .env)
CREATE ROLE n8n LOGIN PASSWORD :'n8n_pw';  -- scan:ok
CREATE ROLE agent LOGIN PASSWORD :'agent_pw';  -- scan:ok
CREATE DATABASE n8n OWNER n8n;
CREATE DATABASE agent OWNER agent;
-- Aucun rôle applicatif ne peut se connecter à la base d'un autre
REVOKE CONNECT ON DATABASE n8n FROM PUBLIC;
REVOKE CONNECT ON DATABASE agent FROM PUBLIC;
SQL

# Schéma de l agent (tables + fonctions), créé par le rôle agent lui-même
# (pendant l initialisation, le socket local est en mode trust : pas de mot de passe)
# Le fichier db/agent_schema.sql appartient à R3 (Sara). Tant que sa branche n'est pas
# fusionnée, il est absent : on démarre quand même (Odoo et n8n n'en ont pas besoin).
if [ -f /schema/agent_schema.sql ]; then
  psql -v ON_ERROR_STOP=1 \
    --username agent --dbname agent -f /schema/agent_schema.sql
else
  echo "AVERTISSEMENT : db/agent_schema.sql absent (fichier de R3). Base agent créée sans schéma."
  echo "Après la fusion de r3 : docker compose exec -T db psql -U agent -d agent -f /schema/agent_schema.sql"
fi
