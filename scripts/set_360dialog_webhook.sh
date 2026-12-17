#!/usr/bin/env bash
# Propriétaire : R2
# Enregistre l'adresse de n8n auprès du Sandbox WhatsApp 360dialog.
# La clé est demandée sans être affichée, ni écrite dans un fichier ou l'historique.
set -euo pipefail
cd "$(dirname "$0")/.."
lire() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed 's/[[:space:]]#.*$//' | tr -d "\"' \r" || true; }
DOMAINE=$(lire NGROK_DOMAIN); DOMAINE=${DOMAINE#https://}; DOMAINE=${DOMAINE%/}
SECRET=$(lire WHATSAPP_VERIFY_TOKEN)
[ -n "$DOMAINE" ] || { echo "❌ NGROK_DOMAIN est vide dans .env"; exit 1; }
[[ "$SECRET" =~ ^[A-Za-z0-9_-]{16,}$ ]] || { echo "❌ WHATSAPP_VERIFY_TOKEN : 16 caractères au moins, lettres et chiffres (openssl rand -hex 16)"; exit 1; }
read -rsp "Clé API 360dialog (rien ne s'affiche) : " CLE; echo
[[ "$CLE" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "❌ Clé vide ou mal copiée"; exit 1; }
CODE=$(curl -sS -o /dev/null -w '%{http_code}' --config - <<CONF
url = "https://waba-sandbox.360dialog.io/v1/configs/webhook"
request = "POST"
header = "Content-Type: application/json"
header = "D360-API-KEY: $CLE"
data = "{\"url\":\"https://$DOMAINE/webhook/whatsapp?token=$SECRET\"}"
CONF
)
case "$CODE" in
  2*) echo "✅ Webhook enregistré (HTTP $CODE)" ;;
  401|403) echo "❌ Clé refusée (HTTP $CODE)"; exit 1 ;;
  *) echo "❌ Échec (HTTP $CODE)"; exit 1 ;;
esac
