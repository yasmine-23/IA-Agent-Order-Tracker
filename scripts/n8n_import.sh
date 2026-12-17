#!/usr/bin/env bash
# Propriétaire : R2
# Importe les 3 workflows dans n8n en reliant chaque nœud au Credential du même nom.
# Les Credentials doivent avoir été créés AVANT dans n8n (voir docs/SETUP_CANAUX.md).
set -euo pipefail
cd "$(dirname "$0")/.."
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"; docker compose exec -T n8n rm -rf /tmp/bullman-import /tmp/creds.json >/dev/null 2>&1 || true' EXIT

# 1. liste des Credentials (on ne garde que id + nom + type, jamais les données chiffrées)
docker compose exec -T n8n n8n export:credentials --all --output=/tmp/creds.json >/dev/null
docker compose exec -T n8n cat /tmp/creds.json \
  | python3 -c "import json,sys; print(json.dumps([{'id':c['id'],'name':c['name'],'type':c['type']} for c in json.load(sys.stdin)]))" \
  > "$TMP/creds.json"

# 2. workflows générés avec les bons ID de Credentials
python3 n8n/build_workflows.py --credentials "$TMP/creds.json" --out "$TMP/wf"

# 3. import
docker compose exec -T n8n mkdir -p /tmp/bullman-import
for f in "$TMP"/wf/*.json; do
  docker compose cp "$f" "n8n:/tmp/bullman-import/$(basename "$f")" >/dev/null
done
docker compose exec -T n8n n8n import:workflow --separate --input=/tmp/bullman-import
echo "✅ Import terminé. Dans n8n : ouvrir chaque workflow, vérifier les Credentials, puis l'activer (Publish/Active)."
