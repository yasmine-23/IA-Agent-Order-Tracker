# Comptes gratuits, canaux et Credentials n8n

Propriétaires : R2 (WhatsApp, ngrok, Telegram client), R4 (Groq), R5 (Telegram gérant), R1 (Odoo, Postgres).

> **Règle d'or** : aucun jeton dans un fichier commité, un message de groupe, une capture ou la vidéo. Les jetons vont **uniquement** dans les Credentials chiffrés de n8n, ou dans `.env` (ignoré par Git) pour les deux secrets WhatsApp.

## Credentials à créer dans n8n (noms EXACTS)

| Nom | Type n8n | Contenu |
|---|---|---|
| `Postgres agent` | Postgres | Host `db`, Database `agent`, User `agent`, Password = `AGENT_DB_PASSWORD`, Port 5432, SSL désactivé |
| `Odoo API (bearer)` | Header Auth | Name `Authorization`, Value `bearer ro_…` (sortie de `make api-key`) |
| `Groq API (bearer)` | Header Auth | Name `Authorization`, Value `Bearer gsk_…` |
| `WhatsApp Cloud API (bearer)` | Header Auth | **Meta** : Name `Authorization`, Value `Bearer <jeton de l'utilisateur système>`. **360dialog** : Name `D360-API-KEY`, Value = la clé seule |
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
3. Le déclencheur Telegram de n8n enregistre lui-même le webhook à l'activation du workflow. Pour cela, `N8N_PUBLIC_URL` doit contenir le domaine ngrok en https (voir la section ngrok).

## ngrok (R2)

1. Créez un compte gratuit sur https://ngrok.com et récupérez le **Authtoken**.
2. Dans **Domains**, notez votre domaine de développement fixe (`xxx.ngrok-free.dev`). Il ne change pas quand l'agent redémarre.
3. Remplissez dans `.env` :
   - `NGROK_AUTHTOKEN` : le Authtoken (secret) ;
   - `NGROK_DOMAIN` : le domaine, **sans** `https://` (exemple : `xxx.ngrok-free.dev`) ;
   - `N8N_PUBLIC_URL` : le même domaine, **avec** `https://` et une barre finale (exemple : `https://xxx.ngrok-free.dev/`).
4. Lancez `make tunnel`, puis `docker compose up -d n8n` pour que n8n relise `.env`.
5. Vérifiez que n8n a pris la bonne adresse :
   ```bash
   docker compose exec -T n8n printenv WEBHOOK_URL
   ```
   La commande doit afficher votre domaine ngrok. Si elle affiche `http://localhost:5678/`, `N8N_PUBLIC_URL` est vide ou n8n n'a pas été redémarré.

6. Limites gratuites : 1 Go sortant par mois et un seul utilisateur. Odoo n'est **jamais** exposé ; seul n8n l'est.

**Pourquoi `N8N_PUBLIC_URL`** : `docker-compose.yml` la transmet à n8n sous le nom `WEBHOOK_URL`. n8n l'utilise pour enregistrer le webhook Telegram, construire l'adresse du webhook WhatsApp et afficher l'URL du chat de test. Sans elle, n8n reste sur `http://localhost:5678/` : le travail en local fonctionne, mais aucun message extérieur n'arrive.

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
2. Dans `.env` : `WHATSAPP_PROVIDER=360dialog` et un `WHATSAPP_VERIFY_TOKEN` long et aléatoire (`openssl rand -hex 16`). `docker-compose.yml` transmet déjà ces deux variables au conteneur n8n ; relancez `docker compose up -d n8n` après les avoir changées.
3. Dans n8n, Credential `WhatsApp Cloud API (bearer)` (même nom), type Header Auth : Name `D360-API-KEY`, Value = la clé seule, **sans** « Bearer ».
4. Workflow 1 actif, ngrok lancé et `N8N_PUBLIC_URL` remplie, puis `bash scripts/set_360dialog_webhook.sh`. Le script enregistre `https://<NGROK_DOMAIN>/webhook/whatsapp?token=<secret>` auprès de 360dialog ; la clé est demandée sans être affichée.
5. Limites : 25 envois au maximum selon la documentation, un seul téléphone (celui qui a envoyé START), réponses Oui/Non en texte.
6. Sécurité : la signature de Meta est remplacée par un secret dans l'adresse du webhook. Sans ce secret, la requête est ignorée.

Pour revenir à Meta : `WHATSAPP_PROVIDER=meta` et remettre le jeton Meta dans le Credential.

## Le jury (sans WhatsApp)

Le jury ne peut pas écrire au numéro de test (5 destinataires au maximum). Il utilise :
- le **chat de test public** du workflow 1, à l'adresse `<N8N_PUBLIC_URL>webhook/05376c21-6368-5c8a-a306-3393d1a9dee9/chat`, accessible via ngrok pendant la période d'évaluation (ngrok affiche d'abord une page d'avertissement : cliquer sur **Visit Site**) ;
- ou le **bot Telegram client**.

En mode démo (`DEMO_MODE=true`), le chat affiche sous chaque réponse la **preuve** : fait, puis champ Odoo, puis valeur.
