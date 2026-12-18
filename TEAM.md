# Répartition de l'équipe : 5 rôles autonomes

Chaque rôle a **ses fichiers**, **ses tests** et **des données simulées**. Il peut donc avancer sans attendre les autres. Les interfaces entre les rôles sont figées dans `contracts/` (voir `contracts/README.md`). Toute modification d'un contrat passe par une PR relue par les deux rôles concernés.

| Rôle | Domaine | Étapes de la Phase A | Charge |
|---|---|---|---|
| **R1 : Fatiha** | Odoo, infrastructure, lecture des commandes | 1, 2, 3 | ≈ 12 h |
| **R2 : Yasmine** | Canaux (WhatsApp, Telegram client, chat), envoi, génération des workflows | 4, 8 | ≈ 12 h |
| **R3 : Sara** | Garde-fous amont, base `agent`, purge | 5, 10 | ≈ 11 h |
| **R4 : Takwa** | Agent IA, prompts, gabarits, vérificateur | 6, 7 | ≈ 12 h |
| **R5 : Firas** | Boucle gérant, tests, sécurité, livrables Devpost (avec le Marketing) | 0, 9, 11, 12, 13 | ≈ 13 h |

**Binômes de relecture et de secours** : Fatiha ↔ Sara, Yasmine ↔ Firas, Takwa ↔ Sara.

Chacun a sa mission détaillée dans `equipe/MISSION_<prénom>.md` et les commandes Git dans `GIT_GUIDE.md`.

> **Tout le code est déjà écrit et testé** : 185 tests JS, tests SQL, 7 tests Odoo, 20 scénarios de bout en bout, et un passage dans un **vrai n8n 2.50.14** relié à un **vrai Odoo 20** (voir `docs/VALIDATION.md`). Le travail de chacun consiste à **l'installer, le comprendre, le brancher sur les vrais comptes gratuits, le tester dans n8n, l'améliorer et le défendre devant le jury**. Pendant la démo, chacun doit pouvoir expliquer ses fichiers.

---

## Règles communes (tout le monde, J0)

1. Lire `README.md`, `contracts/README.md` et sa propre section ci-dessous.
2. `cp .env.example .env`, puis remplir uniquement les lignes de son rôle. Le fichier `.env` n'est **jamais** commité.
3. Installer les prérequis : Docker, Node 22, Python 3.11 ou plus, `make`. Installer aussi [gitleaks](https://github.com/gitleaks/gitleaks).
4. Utiliser une branche par rôle (`feature/odoo-infra`, `feature/channels`, `feature/guardrails`, `feature/ai-agent`, `feature/manager-review`). Les PR vers `main` sont relues par le binôme et la CI doit être verte.
5. Avant **chaque** push : `make test && make scan`.
6. **Ne jamais modifier le code dans l'éditeur n8n.** Modifier les fichiers de `n8n/code/`, puis lancer `make workflows` et `make import`.
7. Aucun secret ne circule dans le groupe de discussion. Chacun crée ses propres comptes gratuits de développement (Groq, bots Telegram de test).
8. **Quota Groq : 100 requêtes par jour et par modèle** depuis le 14/12/2026. Développez avec `USE_MODEL=false`, ou avec les réponses enregistrées dans `fixtures/llm_outputs/`. Le jour de la démo, gardez 20 requêtes de réserve.

---

## R1 : Odoo et infrastructure

**Mission** : fournir un Odoo de test reproductible et une lecture de commande sûre, avec double facteur, une seule porte d'entrée et une clé en lecture seule.

**Fichiers** : `docker-compose.yml`, `odoo/odoo.conf`, `odoo/addons/bullman_support/**`, `db/init/01-create-roles.sh`, `scripts/seed_odoo.py`, `scripts/odoo_api_key.py`, `n8n/code/lib/lookup.js`, `n8n/code/nodes/main_after_odoo.js`, `n8n/code/nodes/main_after_lock.js`, `fixtures/orders/*.json`, `.env.example`, `.gitignore`, `Makefile`. Le `Makefile` est partagé, mais R1 le maintient.

**Étapes** :
1. `make up`, puis `make odoo-init` (création de la base `bullman` et installation de Ventes, Inventaire, Livraison et `bullman_support`), puis `make seed`. Ouvrir http://localhost:8069 (compte `admin`, mot de passe `admin` à changer tout de suite dans les Préférences).
2. `make odoo-test` doit afficher `0 failed, 0 error(s)`. Ce sont les 7 tests du module : bonne paire, casse, mauvaise paire = commande inconnue, utilisateur sans groupe refusé, aucune lecture directe, date dépassée jamais renvoyée.
3. `make api-key` affiche une clé `ro_…` **une seule fois**. La coller dans n8n, dans le Credential « Odoo API (bearer) » (Header Auth : `Authorization` = `bearer ro_…`). Ne la mettre ni dans un fichier, ni dans un message, ni dans une capture.
4. Tester l'API à la main (voir « Vérifications » ci-dessous).
5. Régénérer les fixtures si le seed change. Elles servent à R4 et R5.
6. Préparer pour la démo l'écran Odoo d'une livraison, onglet « Suivi client (agent SAV) ». C'est là qu'on montre d'où viennent les faits.

**Vérifications** (la clé est saisie sans écho et ne reste pas dans l'historique du shell) :
```bash
read -rs K   # coller la clé, puis Entrée
curl -s -X POST localhost:8069/json/2/sale.order/bullman_order_lookup \
  -H "Authorization: bearer $K" -H "X-Odoo-Database: bullman" -H "Content-Type: application/json" \
  -d '{"name":"S00001","email":"camille.martin@example.com"}'     # -> contrat JSON
# même appel avec "lucas.bernard@example.com"                      -> null
# POST /json/2/sale.order/search_read avec {"domain":[]}           -> []  (aucune lecture directe)
# POST /json/2/sale.order/write                                    -> AccessError
unset K
```

**Critères de fin** :
- `docker compose up` sur une machine vierge, avec `odoo-init` et `seed`, prend moins de 15 minutes ;
- les 7 tests Odoo passent ;
- `node --test tests/js/contracts.test.js` passe ;
- l'appel ci-dessus renvoie le contrat, ou `null` pour une mauvaise paire.

**Pièges déjà rencontrés et réglés dans le code** :
- **Odoo 20** remplace `ir.model.access.csv` par `ir.access` (format `operation = r`) et `groups_id` par `group_ids`. Ne pas copier de tutoriel Odoo 16-18.
- Les anciennes routes `/jsonrpc` et `/xmlrpc` sont dépréciées : on n'utilise que **JSON-2** (`/json/2/<modèle>/<méthode>`), avec une clé en bearer. Le nœud « Odoo » natif de n8n utilise encore les anciennes routes : **ne pas l'utiliser**.
- L'utilisateur technique est de type **portail**. Il n'a aucun droit direct, et seule la méthode `bullman_order_lookup` lui donne accès aux données (elle lit en `sudo` après avoir vérifié le groupe et le double facteur). La clé `ro_…` impose en plus un curseur PostgreSQL en lecture seule.
- `with_demo = False` évite que les données de démonstration d'Odoo créent d'autres commandes `S000xx`.
- Le statut « full » d'Odoo signifie que la commande est *sortie de l'entrepôt*, pas *remise au client*. La remise au client se lit dans le champ ajouté `bullman_delivered_at`.

---

## R2 : canaux, envoi et workflows

**Mission** : faire entrer et sortir les messages sur les 3 canaux, puis générer et importer les workflows n8n.

**Fichiers** : `n8n/code/lib/hash.js`, `settings.js`, `channels.js` ; les nœuds `main_wa_verify_token`, `main_norm_*`, `main_settings_context`, `main_prepare_send`, `main_chat_response` ; `n8n/build_workflows.py` (socle et `build_main`) ; `scripts/n8n_import.sh` ; `docs/SETUP_CANAUX.md`.

**Étapes** :
1. Suivre `docs/SETUP_CANAUX.md` :
   - créer le compte ngrok et son domaine de développement fixe, puis `make tunnel` ;
   - créer le bot Telegram **client** ;
   - créer l'application Meta et récupérer le numéro de test ;
   - inscrire **les 5 numéros de l'équipe** comme destinataires autorisés (c'est la limite de Meta) ;
   - créer un **utilisateur système avec un jeton permanent** ;
   - configurer le webhook `https://<NGROK_DOMAIN>/webhook/whatsapp`, avec son jeton de vérification et le secret d'application.
2. Créer les Credentials dans n8n avec **exactement** ces noms : `Postgres agent`, `Odoo API (bearer)`, `Groq API (bearer)`, `WhatsApp Cloud API (bearer)`, `Telegram bot client`, `Telegram bot gérant`.
3. `make import`, puis activer les 3 workflows dans n8n.
4. Tester le chat de test : ouvrir le nœud « Chat de test (jury) », copier l'URL publique et faire T1 (voir `docs/TEST_LOG.md`).
5. Tester Telegram (T7) et WhatsApp (T15, T18) depuis son téléphone.
6. Préparer l'URL du chat pour le jury et vérifier qu'elle passe par ngrok depuis un autre réseau (4G).

**Tests** : `node --test tests/js/channels_manager.test.js` (partie canaux) et les scénarios T7, T15 et T18.

**Critères de fin** :
- les 3 canaux répondent ;
- un vocal reçoit le message fixe ;
- les boutons Oui/Non arrivent sur WhatsApp et sur Telegram ;
- un même webhook reçu deux fois ne produit qu'une seule réponse ;
- une signature WhatsApp fausse est rejetée.

**Pièges** :
- Hors de la fenêtre de 24 h, WhatsApp n'accepte que des modèles approuvés : l'erreur 131047 apparaît dans le journal.
- Un destinataire non autorisé provoque l'erreur 131030.
- Un jeton temporaire expiré provoque l'erreur 190 : utiliser le jeton de l'utilisateur système.
- Si `getBinaryDataBuffer` n'est pas disponible dans le nœud « Normaliser WhatsApp », vérifier la variable `N8N_DEFAULT_BINARY_DATA_MODE`. Ne passer `WHATSAPP_VERIFY_SIGNATURE=false` qu'**en local**, jamais pour la démo.

---

## R3 : garde-fous amont et base `agent`

**Mission** : décider **par code**, avant tout appel au modèle, ce qui est ignoré, ce qui est demandé au client, ce qui est recherché dans Odoo et ce qui part à un humain.

**Fichiers** : `db/agent_schema.sql`, `tests/sql/test_agent_schema.sql`, `n8n/code/lib/guard.js`, `messages.js` ; les nœuds `main_guard` et `main_end_turn` ; `build_housekeeping` dans le générateur ; `tests/js/guard.test.js`.

**Étapes** :
1. `make test-sql` (limiteur 5 min, puis 30 min, puis 24 h ; liste blanche ; verrou après 3 échecs ; mémoire de 8 messages ; cas ; boîte d'envoi ; purge) et `node --test tests/js/guard.test.js` : tout doit passer.
2. **Avec le Marketing** : récolter au moins 60 vraies formulations de clients (FR et EN), ajouter chaque phrase dans `guard.test.js` avec l'intention attendue, puis enrichir `KEYWORDS` jusqu'à ce que tout passe. Le taux d'erreur mesuré va dans la section Responsible AI.
3. Faire relire les messages fixes de `messages.js` par le Marketing (ton, longueur, aucune promesse).
4. Vérifier dans n8n les scénarios T4, T5, T11 et T14, puis le workflow « 3. Purge et rappels ».
5. Documenter la durée de conservation (déjà dans l'en-tête de `agent_schema.sql`) pour la section Responsible AI.

**Critères de fin** :
- au moins 60 phrases classées sans erreur ;
- une injection ne déclenche **aucune** recherche ;
- le 7e message dans la même minute est bloqué, avec une seule alerte au gérant ;
- la purge supprime bien les données au-delà des durées prévues.

**Règle** : en cas de doute, la demande part à un humain. Une intention sensible n'appelle jamais le modèle. Ajouter un mot-clé ambigu (comme « avoir » ou « remise ») crée des faux positifs : ajouter d'abord le test, ensuite le mot-clé.

---

## R4 : agent IA et vérificateur

**Mission** : rédiger la réponse uniquement à partir de la ligne Odoo, puis **prouver par code** que chaque fait vient de cette ligne.

**Fichiers** : `prompts/system_v1.md`, `prompts/draft_unhappy_v1.md`, `n8n/code/lib/agent.js`, `verifier.js`, `templates.js` ; les nœuds `main_prepare_agent`, `main_read_primary`, `main_read_fallback`, `main_verify`, `main_prepare_draft`, `main_read_draft` ; `fixtures/llm_outputs/` ; `tests/js/verifier.test.js` et `agent.test.js`.

**Étapes** :
1. Créer sa clé Groq gratuite, **activer la Zero Data Retention** (Data Controls) et créer le Credential « Groq API (bearer) » (`Authorization` = `Bearer gsk_…`).
2. `node --test tests/js/verifier.test.js tests/js/agent.test.js` doit passer sans réseau et sans quota.
3. Dans n8n, avec `USE_MODEL=true`, faire **au plus 10 vrais appels par jour** sur les commandes S00001 à S00010. Enregistrer chaque sortie dans `fixtures/llm_outputs/<commande>_<cas>.json` et ajouter un test par sortie. Si le vrai modèle produit une phrase correcte mais bloquée, corriger d'abord le **prompt**, puis éventuellement le vérificateur, avec un test.
4. Mesurer les tokens réels avec la vue `agent.daily_stats` : colonnes `tokens_in` et `tokens_out`. Les reporter dans `docs/devpost/AI_DISCLOSURE.md`.
5. Préparer pour la vidéo un cas où le vérificateur **bloque** une réponse (scénario T12).

**Critères de fin** :
- tous les gabarits passent le vérificateur sur les 10 commandes ;
- les sorties fautives (date inventée, numéro de suivi inventé, mauvais état, injection suivie) sont bloquées ;
- le repli sur le 2e modèle fonctionne en cas de 429.

**Ce que le vérificateur contrôle** : dates (formats numériques, en lettres FR/EN et ISO), heures, numéros de commande et de suivi, liens, montants, transporteurs, états (y compris les négations et le futur), causes de retard (liste fermée), lieux, téléphones et e-mails (interdits), promesses (interdites), dates relatives (interdites) et faits déclarés par le modèle.

---

## R5 : gérant, qualité et livrables

**Mission** : rendre le contrôle humain **réel et démontrable**, garantir la sécurité, produire les livrables Devpost avec le Marketing.

**Fichiers** : `n8n/code/lib/manager.js` ; les nœuds `mgr_*`, `main_prepare_case`, `main_case_message`, `main_after_case`, `hk_reminders` ; `build_manager` dans le générateur ; `tests/integration/*` ; `scripts/scan_secrets.sh`, `.gitleaks.toml`, `.github/workflows/ci.yml` ; `docs/**`.

**Étapes** :
1. **Étape 0 avec le Marketing** : appliquer `docs/STEP0_PROTOCOLE_CHRONO.md` (20 demandes simulées, chronométrées avant puis après).
2. Créer le bot Telegram **gérant**, récupérer `TELEGRAM_MANAGER_CHAT_ID` et `TELEGRAM_MANAGER_USER_ID` (voir `docs/SETUP_CANAUX.md`), puis créer le Credential « Telegram bot gérant ».
3. `ODOO_TEST_KEY=ro_… make test-sim` : les 20 scénarios doivent passer. Ils rejouent les workflows exportés avec le vrai Odoo et la vraie base.
4. Dans **n8n**, rejouer chaque scénario de `docs/TEST_LOG.md` et noter l'**ID d'exécution n8n** réel. C'est la preuve demandée par le jury.
5. Vérifier H1 (refus), H2 (texte libre), H3 (double clic) et H4 (inconnu), avec une capture **sans aucune clé visible**.
6. `make scan` doit être vert, ainsi que la CI GitHub (gitleaks sur tout l'historique).
7. Finaliser `docs/devpost/*` (en anglais) avec le Marketing, puis le storyboard vidéo de `docs/devpost/VIDEO_STORYBOARD.md`.

**Critères de fin** :
- les 4 décisions du gérant sont prouvées par des ID d'exécution ;
- un inconnu qui écrit au bot gérant est ignoré ;
- la CI est verte ;
- toute la checklist Devpost est cochée (voir `README.md`).

---

## Calendrier type (à caler sur la date limite)

| Jour | Tout le monde | Point de synchronisation |
|---|---|---|
| J0 | Réunion de 1 h : contrats, comptes gratuits, `.env` | Tout le monde a `make test` vert en local |
| J1 | R1 : Odoo et clé ; R2 : canaux ; R3 : phrases réelles ; R4 : Groq et premiers appels ; R5 : bot gérant et chronométrage « avant » | 15 min : la clé Odoo est dans n8n, `make import` est fait |
| J2 | Chacun teste sa partie **dans n8n** | Le parcours T1 fonctionne sur le chat de test |
| J3 | WhatsApp de bout en bout, boucle gérant H1 à H4 | Journal de tests rempli (ID n8n) |
| J4 | Mesures « après », AI Disclosure (tokens), Responsible AI, tournage | Vidéo de moins de 3 min montrant le refus du gérant |
| J5 | Gel du code, `make scan`, `SECURITY_ALLOWLIST` vidée, soumission | Checklist Devpost cochée |
