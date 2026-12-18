# Mission de Yasmine : R2, canaux, envoi et workflows n8n

**Branche** : `feature/channels` · **Binôme de relecture** : Firas · **Ordre** : en même temps que Fatiha (les comptes Meta prennent du temps).

## Vos fichiers (paquet `2_Yasmine_R2_canaux.zip`)
- `n8n/code/lib/hash.js` (SHA-256/HMAC en JS pur), `settings.js` (nœud « Réglages »), `channels.js` (normalisation, composition, envoi)
- les nœuds `main_wa_verify_token`, `main_norm_whatsapp`, `main_norm_telegram`, `main_norm_chat`, `main_settings_context`, `main_prepare_send`, `main_chat_response`
- `n8n/build_workflows.py` (générateur), `n8n/workflows/*.json` (exports générés), `scripts/n8n_import.sh`
- `docs/SETUP_CANAUX.md`

## Pour rendre le projet fonctionnel
1. **J0** : suivre `docs/SETUP_CANAUX.md` :
   - créer l'application Meta, récupérer le numéro de test et inscrire **les 5 numéros de l'équipe** ;
   - créer l'**utilisateur système** avec un jeton permanent ;
   - créer le compte ngrok et noter son domaine fixe ;
   - créer le bot Telegram **client**.
2. Dans `.env`, remplir `NGROK_*`, `WHATSAPP_*` (dont `WHATSAPP_APP_SECRET`), puis `make tunnel` et `docker compose up -d n8n`.
3. Dans n8n (http://localhost:5678), créer les Credentials avec leurs noms **exacts** : `Postgres agent`, `Odoo API (bearer)` (avec Fatiha), `Groq API (bearer)` (avec Takwa), `WhatsApp Cloud API (bearer)`, `Telegram bot client` et `Telegram bot gérant` (avec Firas).
4. `make import`, puis **activer** les 3 workflows. Le déclencheur Telegram enregistre son webhook à l'activation.
5. Webhook Meta : `https://<NGROK_DOMAIN>/webhook/whatsapp`, avec le jeton de vérification, puis abonner le champ `messages`.
6. **Points à valider (pas testés sur le vrai réseau)** :
   - envoi WhatsApp réel et boutons interactifs Oui/Non ;
   - boutons Telegram ;
   - lecture du corps brut dans « Normaliser WhatsApp » (si elle échoue, voir `TEAM.md` ; **jamais** `WHATSAPP_VERIFY_SIGNATURE=false` pour la démo).
7. Envoyer à l'équipe l'URL publique du nœud « Chat de test (jury) » et la tester depuis la 4G.
8. Tests à noter dans `docs/TEST_LOG.md` : T1 (chat), T7 (vocal), T15 (WhatsApp), T18 (vérification du webhook).

## Règle
Ne jamais modifier le code dans l'éditeur n8n. Modifier `n8n/code/`, puis `make workflows` et `make import`. Vous êtes la gardienne des exports : à chaque PR des autres, relancez `python3 n8n/build_workflows.py` et commitez `n8n/workflows/`.

## Critères de fin
- les 3 canaux répondent ;
- un vocal reçoit le message fixe ;
- les boutons Oui/Non fonctionnent ;
- une signature WhatsApp fausse est rejetée ;
- l'URL du chat du jury fonctionne hors du réseau local.
