#!/usr/bin/env bash
# Propriétaire : R5
# À lancer avant CHAQUE push (make scan) et en CI. Échoue si un secret ou une donnée
# personnelle réelle est trouvé dans les fichiers suivis par Git ou dans les exports n8n.
# Rappel hackathon : une clé publiée (code, historique, vidéo, capture) = disqualification.
set -uo pipefail
cd "$(dirname "$0")/.."
FAIL=0
red() { printf '\033[31m%s\033[0m\n' "$*"; }
ok() { printf '\033[32m%s\033[0m\n' "$*"; }

# Fichiers examinés : tout ce que Git suit (ou suivrait), sans le script lui-même
mapfile -t FILES < <( (git ls-files 2>/dev/null; git ls-files --others --exclude-standard 2>/dev/null) | sort -u \
  | grep -vE '^(scripts/scan_secrets\.sh|\.gitleaks\.toml)$' | while read -r f; do [ -f "$f" ] && echo "$f"; done)

check() { # nom, regex (grep -P). Une ligne contenant « scan:ok » est une valeur de test assumée.
  local name="$1" re="$2" hits
  hits=$(grep -nIP "$re" "${FILES[@]}" 2>/dev/null | grep -v 'scan:ok' | head -5)
  if [ -n "$hits" ]; then red "✗ $name"; echo "$hits" | sed 's/^/    /'; FAIL=1; else ok "✓ $name"; fi
}

echo "== Secrets =="
check "clé Groq (gsk_…)"                 'gsk_[A-Za-z0-9]{20,}'
check "clé API Odoo (ro_… / hex 40+)"     '\bro_[0-9a-f]{20,}|\b[0-9a-f]{40}(_[a-z0-9]+)?\b'
check "jeton Meta / WhatsApp (EAA…)"     '\bEAA[A-Za-z0-9]{30,}'
check "jeton de bot Telegram"            '\b\d{8,10}:[A-Za-z0-9_-]{35}\b'
check "jeton ngrok"                      '\b[0-9A-Za-z]{20,}_[0-9A-Za-z]{20,}\b'
check "clé privée"                       '-----BEGIN [A-Z ]*PRIVATE KEY-----'
check "mot de passe en dur"              '(?i)(password|passwd|secret|token)\s*[:=]\s*["'"'"'](?!:)[^"'"'"'\s:]{8,}["'"'"']'

echo "== Données personnelles =="
check "e-mail réel (hors @example.com)"  '(?i)[a-z0-9._%+-]+@(?!example\.com\b|example\.org\b|example\.net\b|n8n\.io\b)[a-z0-9-]+\.[a-z]{2,}'
check "numéro de téléphone FR"           '(?<![\w/])(\+33\s?|0033\s?|0)[67](?:[\s.-]?\d{2}){4}(?!\w)'

echo "== Fichiers interdits =="
if git ls-files --error-unmatch .env >/dev/null 2>&1; then red "✗ .env est suivi par Git !"; FAIL=1; else ok "✓ .env non suivi"; fi
if ls n8n/workflows/*.json >/dev/null 2>&1; then
  if grep -l '"pinData": {[^}]' n8n/workflows/*.json >/dev/null 2>&1; then red "✗ pinData non vide dans un export n8n (données d'exécution)"; FAIL=1; else ok "✓ exports n8n sans données épinglées"; fi
  if grep -nE '"(accessToken|apiKey|password|token)"\s*:' n8n/workflows/*.json >/dev/null 2>&1; then red "✗ champ sensible dans un export n8n"; FAIL=1; else ok "✓ exports n8n sans champ sensible"; fi
fi

echo "== Avant livraison =="
if [ -f .env ] && grep -qE '^SECURITY_ALLOWLIST=.+' .env; then
  echo "⚠️  SECURITY_ALLOWLIST n'est pas vide dans .env : à vider avant la démo finale et la livraison."
fi

echo "== Historique Git (gitleaks) =="
if command -v gitleaks >/dev/null 2>&1; then
  if gitleaks detect --source . --log-opts="--all" --no-banner --redact >/dev/null 2>&1; then ok "✓ gitleaks : historique propre"; else red "✗ gitleaks a trouvé un secret dans l'historique (gitleaks detect --source . -v)"; FAIL=1; fi
else
  echo "ℹ️  gitleaks non installé : l'historique est vérifié par la CI GitHub (installer : https://github.com/gitleaks/gitleaks)"
fi

[ $FAIL -eq 0 ] && ok "Aucun secret ni donnée personnelle détecté." || red "ÉCHEC : corriger avant de pousser. Si un secret a déjà été poussé : le RÉVOQUER d'abord, puis nettoyer l'historique."
exit $FAIL
