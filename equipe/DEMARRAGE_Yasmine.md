# Démarrage de Yasmine (R2 : canaux et workflows n8n)

**Branche** : `feature/channels` · **Paquet** : `2_Yasmine_R2_canaux.zip`

**Ordre de démarrage de l'équipe** :
1. Firas crée le dépôt ;
2. Fatiha lance Odoo et crée la clé ;
3. Yasmine branche les canaux et n8n ;
4. Sara et Takwa travaillent en parallèle dès J0, avec leurs tests hors ligne.

## 0. Installer les outils (une seule fois, environ 30 min)

| Outil | Windows | macOS | Linux |
|---|---|---|---|
| Git | [Git for Windows](https://git-scm.com/download/win) (fournit **Git Bash**) | `xcode-select --install` | `sudo apt install git` |
| WSL (Ubuntu), pour `make` et Docker | PowerShell **administrateur** : `wsl --install`, puis redémarrer | — | — |
| Docker | [Docker Desktop](https://www.docker.com/products/docker-desktop/) avec l'option « Use WSL 2 » cochée | Docker Desktop | `sudo apt install docker.io docker-compose-v2` |
| Node.js 22 | dans WSL : `curl -fsSL https://deb.nodesource.com/setup_22.x \| sudo -E bash - && sudo apt install -y nodejs` | `brew install node@22` | comme pour WSL |
| Python 3.11 ou plus, `make` | dans WSL : `sudo apt install -y python3 make` | `brew install python make` | `sudo apt install python3 make` |
| gitleaks | dans WSL : télécharger la version Linux sur [la page des versions](https://github.com/gitleaks/gitleaks/releases) | `brew install gitleaks` | comme pour WSL |

**Sous Windows, tapez toutes les commandes de ce fichier dans le terminal Ubuntu (WSL)**, et clonez le projet dans `~/` (pas dans `C:\`).

Vérification : `git --version && docker --version && node --version && python3 --version && make --version` doit afficher 5 versions, sans erreur.

## 1. Récupérer le projet

Firas crée d'abord le dépôt avec le socle (environ 15 min, `GIT_GUIDE.md` section 2). Pendant ce temps, installez les outils de la section 0.

```bash
cd ~
git clone https://github.com/yasmine-23/IA-Agent-Order-Tracker.git
cd IA-Agent-Order-Tracker
git switch feature/channels
# copier VOTRE paquet sur votre branche (assemblage, GIT_GUIDE.md section 2 bis)
unzip ~/Téléchargements/2_Yasmine_R2_canaux.zip -d /tmp/paquet
cp -r /tmp/paquet/2_Yasmine_R2_canaux/bullman-support-agent/. .
git add -A && git commit -m "R2: import du paquet Yasmine" && git push
```

Quand Firas a fusionné les 5 branches : `git pull origin main`. Vous avez alors **le projet complet**.

## 2. Ce que vous pouvez faire TOUT DE SUITE (sans attendre personne)

Créez les comptes, car Meta peut demander une vérification :
1. **ngrok** : https://ngrok.com → Sign up → notez votre **Authtoken** et votre **domaine de dev** (Domains).
2. **Telegram** : dans @BotFather, `/newbot`, et créez le bot **client** (ex. `bullman_client_demo_bot`). Gardez le jeton pour vous.
3. **Meta** : https://developers.facebook.com → Create App (Business) → ajoutez WhatsApp → API Setup. Inscrivez les **5 numéros de l'équipe** et notez le **Phone number ID**.
4. **Jeton permanent** : Business Settings → System users → Add → Assign assets (votre app, Full control) → Generate token (`whatsapp_business_messaging` et `whatsapp_business_management`).

Tout est détaillé dans `docs/SETUP_CANAUX.md`.

## 3. Lancer (quand Fatiha a dit « Odoo et la clé sont prêts »)

Sur votre machine, refaites les étapes de lancement de Fatiha (`make up`, `make odoo-init`, `make seed`, `make api-key`). Ou travaillez sur la machine où tourne la démo. Ensuite :

```bash
nano .env              # NGROK_AUTHTOKEN, NGROK_DOMAIN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET
make tunnel            # ngrok vers n8n
docker compose up -d n8n
```

Dans n8n (http://localhost:5678), créez le compte local, puis les 6 Credentials avec leurs **noms exacts** :
`Postgres agent`, `Odoo API (bearer)`, `Groq API (bearer)`, `WhatsApp Cloud API (bearer)`, `Telegram bot client`, `Telegram bot gérant`.

```bash
make import            # importe les 3 workflows, reliés aux Credentials
```

Dans n8n, ouvrez chaque workflow et **activez-le** (Publish/Active).

## 4. À faire EN PREMIER, puis vérifier que ça marche

1. Ouvrez le workflow « 1. Messages clients », puis le nœud **Chat de test (jury)**. Ouvrez l'URL du chat et écrivez : `Où est ma commande S00002 ? lucas.bernard@example.com`. Vous devez voir une réponse avec « 15 sur 15 OK ».
2. Sur Meta, dans WhatsApp → Configuration → Webhook, mettez l'URL `https://<NGROK_DOMAIN>/webhook/whatsapp` et votre jeton de vérification, choisissez « Verify and save », puis abonnez le champ `messages`.
3. Depuis votre téléphone, envoyez « S00008 louis.durand@example.com » au numéro de test. Vous devez recevoir la réponse avec les boutons Oui/Non.
4. Envoyez l'URL du chat au groupe et testez-la depuis la 4G.

## 5. Si ça bloque

| Erreur | Cause |
|---|---|
| 131030 | votre numéro n'est pas dans la liste des 5 destinataires |
| 190 | jeton expiré : utilisez celui de l'utilisateur système |
| le webhook Meta ne se vérifie pas | le workflow 1 n'est pas actif, ou ngrok n'est pas lancé |
| WhatsApp ne répond rien | regardez les Executions de n8n ; si la signature est refusée, vérifiez `WHATSAPP_APP_SECRET` |

Règle : **ne modifiez jamais le code dans n8n**. Modifiez `n8n/code/`, puis `make workflows` et `make import`.

Votre binôme : **Firas**. Votre suite : `2_LISEZ-MOI_MISSION.md`.
