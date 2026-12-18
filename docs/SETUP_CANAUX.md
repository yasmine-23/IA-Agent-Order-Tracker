# Comptes gratuits, canaux et Credentials n8n

Propriétaires : R2 (WhatsApp, ngrok, Telegram client), R4 (Groq), R5 (Telegram gérant), R1 (Odoo, Postgres).

> **Règle d'or** : aucun jeton dans un fichier commité, un message de groupe, une capture ou la vidéo. Les jetons vont **uniquement** dans les Credentials chiffrés de n8n, ou dans `.env` (ignoré par Git) pour les deux secrets WhatsApp.

## Credentials à créer dans n8n (noms EXACTS)

| Nom | Type n8n | Contenu |
|---|---|---|
| `Postgres agent` | Postgres | Host `db`, Database `agent`, User `agent`, Password = `AGENT_DB_PASSWORD`, Port 5432, SSL désactivé |
| `Odoo API (bearer)` | Header Auth | Name `Authorization`, Value `bearer ro_…` (sortie de `make api-key`) |
| `Groq API (bearer)` | Header Auth | Name `Authorization`, Value `Bearer gsk_…` |
| `WhatsApp Cloud API (bearer)` | Header Auth | Name `Authorization`, Value `Bearer <jeton de l'utilisateur système>` |
| `Telegram bot client` | Telegram API | jeton du bot client (@BotFather) |
| `Telegram bot gérant` | Telegram API | jeton du bot gérant (@BotFather) |

`make import` relie automatiquement chaque nœud au Credential du même nom.

## Groq (R4)

1. Créez un compte sur https://console.groq.com (sans carte bancaire), puis allez dans **API Keys** et choisissez **Create API Key**.
2. Dans **Settings → Data Controls**, activez **Zero Data Retention**. C'est à mentionner dans Responsible AI.
3. Les limites de l'offre gratuite, vérifiées le 16/12/2026, sont de 10 requêtes par minute, **100 requêtes par jour et par modèle**, 8 000 tokens par minute et 200 000 tokens par jour. Les limites s'appliquent à toute l'organisation Groq : ajouter des clés n'augmente pas le quota.

## Telegram (R2 : bot client, R5 : bot gérant)

1. Dans Telegram, ouvrez @BotFather, lancez `/newbot` et créez deux bots, par exemple `bullman_client_demo_bot` et `bullman_gerant_demo_bot`.
2. **Récupérer le chat_id et le user_id du gérant** :
   - le gérant envoie `/start` au bot gérant ;
   - ouvrez dans un navigateur **privé** `https://api.telegram.org/bot<JETON>/getUpdates` (le jeton est dans l'adresse : ne faites **aucune capture**) ;
   - relevez `message.chat.id` et `message.from.id` ;
   - mettez-les dans `.env` (`TELEGRAM_MANAGER_CHAT_ID` et `TELEGRAM_MANAGER_USER_ID`), puis `docker compose up -d n8n`.
3. Le déclencheur Telegram de n8n enregistre lui-même le webhook à l'activation du workflow. Pour cela, `WEBHOOK_URL` (le domaine ngrok) doit être en https.

## ngrok (R2)

1. Créez un compte gratuit sur https://ngrok.com et récupérez le **Authtoken**.
2. Dans **Domains**, notez votre domaine de développement fixe (`xxx.ngrok-free.dev`). Il ne change pas quand l'agent redémarre.
3. Remplissez `NGROK_AUTHTOKEN` et `NGROK_DOMAIN` dans `.env`.
4. Dès qu'on utilise ngrok, renseignez aussi **`N8N_PUBLIC_URL=https://<domaine-ngrok>/`** dans `.env` (avec `https://` et la barre finale). n8n s'en sert comme `WEBHOOK_URL` : c'est l'adresse qu'il donne à Telegram, à WhatsApp et au chat de test. Si elle reste vide, n8n annonce `http://localhost:5678/`, qui n'est pas joignable depuis Internet.
5. Lancez `make tunnel`, puis `docker compose up -d n8n` pour que n8n relise la variable.
6. Limites gratuites : 1 Go sortant par mois et un seul utilisateur. Odoo n'est **jamais** exposé ; seul n8n l'est.

## WhatsApp Cloud API, numéro de test (R2)

1. Sur https://developers.facebook.com, choisissez **Create App** (type Business), puis ajoutez le produit **WhatsApp**. Meta crée automatiquement un compte de test et un **numéro de test**.
2. Dans **WhatsApp → API Setup**, ajoutez les **5 numéros de l'équipe** comme destinataires autorisés (5 au maximum). Notez le **Phone number ID** et mettez-le dans `WHATSAPP_PHONE_NUMBER_ID`.
3. **Jeton permanent** : allez dans Business Settings → Users → **System users** et choisissez **Add**. Ensuite :
   - **Assign assets**, sélectionnez l'application et cochez **Full control** ;
   - **Generate token** avec les permissions `whatsapp_business_messaging` et `whatsapp_business_management` ;
   - collez le jeton dans le Credential `WhatsApp Cloud API (bearer)`.
   Le jeton temporaire de la page API Setup expire au bout de 24 h environ (erreur 190).
4. **Webhook** : dans WhatsApp → Configuration, renseignez :
   - Callback URL : `https://<NGROK_DOMAIN>/webhook/whatsapp` (le workflow 1 doit être **actif**) ;
   - Verify token : la valeur de `WHATSAPP_VERIFY_TOKEN` ;
   - choisissez **Verify and save**, puis abonnez le champ `messages`.
5. **Signature** : copiez App settings → Basic → **App secret** dans `WHATSAPP_APP_SECRET`. Gardez `WHATSAPP_VERIFY_SIGNATURE=true`.
6. Pour démarrer une conversation de test, chaque membre envoie d'abord un message au numéro de test, ce qui ouvre la fenêtre de 24 h.
7. Erreurs fréquentes :
   - **131030** : le destinataire n'est pas dans la liste autorisée ;
   - **131047** : la fenêtre de 24 h est dépassée (le client doit réécrire) ;
   - **190** : jeton expiré.

## WhatsApp sans compte Meta vérifié : Sandbox 360dialog (R2)

À utiliser si Meta restreint le compte de test (erreur 131031, vérification d'entreprise exigée).

1. Envoyez `START` sur WhatsApp au +55 11 4673-3492 : la clé API arrive en réponse. C'est un **secret**.
2. Dans `.env` : `WHATSAPP_PROVIDER=360dialog` et un `WHATSAPP_VERIFY_TOKEN` long et aléatoire (`openssl rand -hex 16`). La variable `WHATSAPP_PROVIDER` doit aussi être transmise au conteneur n8n.
3. Dans n8n, Credential `WhatsApp Cloud API (bearer)` (même nom), type Header Auth : Name `D360-API-KEY`, Value = la clé seule, **sans** « Bearer ».
4. Workflow 1 actif et ngrok lancé, puis `bash scripts/set_360dialog_webhook.sh`.
5. Limites : 25 envois au maximum selon la documentation, un seul téléphone (celui qui a envoyé START), réponses Oui/Non en texte.
6. Sécurité : la signature de Meta est remplacée par un secret dans l'adresse du webhook. Sans ce secret, la requête est ignorée.

Pour revenir à Meta : `WHATSAPP_PROVIDER=meta` et remettre le jeton Meta dans le Credential.

## Le jury (sans WhatsApp)

Le jury ne peut pas écrire au numéro de test (5 destinataires au maximum). Il utilise :
- le **chat de test public** du workflow 1 (URL du nœud « Chat de test (jury) », accessible via ngrok pendant la période d'évaluation) ;
- ou le **bot Telegram client**.

En mode démo (`DEMO_MODE=true`), le chat affiche sous chaque réponse la **preuve** : fait, puis champ Odoo, puis valeur.
