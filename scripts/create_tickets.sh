#!/usr/bin/env bash
# Crée les 5 tickets (GitHub Issues) de l'équipe, avec étiquettes et assignations.
# Prérequis : GitHub CLI installé (https://cli.github.com) et connecté :  gh auth login
# Usage (depuis la racine du dépôt) :
#   GH_FATIHA=pseudo GH_YASMINE=pseudo GH_SARA=pseudo GH_TAKWA=pseudo GH_FIRAS=pseudo bash scripts/create_tickets.sh
# Sans pseudos, les tickets sont créés sans assignation (à faire ensuite sur GitHub).
set -euo pipefail
cd "$(dirname "$0")/.."
command -v gh >/dev/null || { echo "Installer GitHub CLI : https://cli.github.com puis « gh auth login »"; exit 1; }

gh label create "R1-odoo"       --color 1D76DB --description "Odoo et infra (Fatiha)"        --force
gh label create "R2-canaux"     --color 0E8A16 --description "Canaux et workflows (Yasmine)" --force
gh label create "R3-garde-fous" --color FBCA04 --description "Garde-fous (Sara)"             --force
gh label create "R4-ia"         --color 5319E7 --description "IA et vérificateur (Takwa)"    --force
gh label create "R5-gerant"     --color D93F0B --description "Gérant et livrables (Firas)"   --force
gh label create "bloquant"      --color B60205 --description "D'autres personnes attendent ce ticket" --force

create() { # fichier, étiquettes, pseudo github
  local file="$1" labels="$2" who="${3:-}" title
  title=$(head -1 "$file" | sed 's/^## //')
  if [ -n "$who" ]; then
    gh issue create --title "$title" --body-file "$file" --label "$labels" --assignee "$who"
  else
    gh issue create --title "$title" --body-file "$file" --label "$labels"
  fi
}

create .github/tickets/R1_Fatiha.md  "R1-odoo,bloquant"   "${GH_FATIHA:-}"
create .github/tickets/R2_Yasmine.md "R2-canaux,bloquant" "${GH_YASMINE:-}"
create .github/tickets/R3_Sara.md    "R3-garde-fous"      "${GH_SARA:-}"
create .github/tickets/R4_Takwa.md   "R4-ia"              "${GH_TAKWA:-}"
create .github/tickets/R5_Firas.md   "R5-gerant,bloquant" "${GH_FIRAS:-}"
echo "✅ 5 tickets créés : gh issue list"
