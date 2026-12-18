# Guide Git : comment chacun pousse son travail sur GitHub

Projet **Bullman Support Agent**, équipe HETIC 2026.

| Personne | Rôle | Branche |
|---|---|---|
| Fatiha | R1 : Odoo et infra | `feature/odoo-infra` |
| Yasmine | R2 : canaux et workflows | `feature/channels` |
| Sara | R3 : garde-fous | `feature/guardrails` |
| Takwa | R4 : IA et vérificateur | `feature/ai-agent` |
| Firas | R5 : gérant et livrables (prépare le dépôt) | `feature/manager-review` |

Les correctifs passent par des branches courtes `fix/<sujet>` ou `docs/<sujet>` (ex. `fix/verifier-dates-fr`).

**Règle d'or : personne ne pousse directement sur `main`.** On pousse sur sa branche, puis on ouvre une Pull Request (PR), relue par son binôme.

---

## 0. Quel terminal utiliser ?

| Système | Terminal | Remarque |
|---|---|---|
| **Windows** | **Git Bash** (installé avec [Git for Windows](https://git-scm.com/download/win)) pour toutes les commandes `git` | `make` n'existe pas dans Git Bash : pour `make up`, `make test`, etc., utilisez **WSL (Ubuntu)**, ou tapez à la main les commandes du `Makefile`. Docker Desktop doit être lancé. |
| **macOS** | Terminal | `git` et `make` sont fournis avec `xcode-select --install` |
| **Linux** | Terminal | `sudo apt install git make` |

Conseil Windows : clonez le projet **dans WSL** (`/home/<vous>/...`) plutôt que dans `C:\`. Docker y est plus rapide et `make` fonctionne.

---

## 1. Une seule fois par personne : configurer Git

```bash
git config --global user.name "Prénom Nom"
git config --global user.email "votre-email-github@example.com"
git config --global init.defaultBranch main
git config --global pull.rebase false
# Windows uniquement : éviter les problèmes de fins de ligne
git config --global core.autocrlf input
```

**Connexion à GitHub**, au choix :
- **HTTPS (le plus simple)** : au premier `git push`, une fenêtre GitHub s'ouvre (Git for Windows ou macOS) ; sinon, utilisez un *Personal Access Token* comme mot de passe (GitHub → Settings → Developer settings → Tokens).
- **SSH** :
  ```bash
  ssh-keygen -t ed25519 -C "votre-email-github@example.com"   # Entrée à chaque question
  cat ~/.ssh/id_ed25519.pub                                    # copier la ligne
  # GitHub → Settings → SSH and GPG keys → New SSH key → coller
  ssh -T git@github.com                                        # doit dire « Hi <pseudo> »  (scan:ok)
  ```

> Un jeton GitHub, une clé SSH privée ou un mot de passe ne se partagent **jamais** dans le groupe, ni dans un fichier du projet.

---

## 2. Firas seulement : créer le dépôt avec le SOCLE (une seule fois, le J0)

Le projet est découpé en 5 paquets : `1_Fatiha…zip`, `2_Yasmine…zip`, `3_Sara…zip`, `4_Takwa…zip` et `5_Firas…zip`. Le paquet de Firas contient le **socle commun** (dossier `00_socle/`) et sa partie R5 (dossier `R5_firas/`).

1. Sur GitHub, choisissez **New repository**, nommez-le `IA-Agent-Order-Tracker`, en **Public**, **sans** README, `.gitignore` ni licence.
2. Dans le terminal :

```bash
unzip 5_Firas_R5_gerant_et_socle.zip
mkdir bullman-support-agent
cp -r 5_Firas_R5_gerant_et_socle/00_socle/bullman-support-agent/. bullman-support-agent/
cd bullman-support-agent
git init -b main
git add -A
git status                         # vérifier que .env N'APPARAÎT PAS
git commit -m "Socle commun : README, Makefile, contrats, guides"
git remote add origin https://github.com/yasmine-23/IA-Agent-Order-Tracker.git
git push -u origin main
for b in feature/odoo-infra feature/channels feature/guardrails feature/ai-agent feature/manager-review; do git branch "$b"; git push -u origin "$b"; done
```

3. Dans **Settings → Collaborators**, invitez Fatiha, Yasmine, Sara et Takwa.
4. **N'activez PAS encore la protection de `main`** : elle bloquerait l'assemblage. Activez-la à la fin de l'étape 2 bis.

---

## 2 bis. Assemblage (J0, 30 min, tout le monde)

Chacun pousse **son paquet** sur **sa branche**, puis Firas fusionne les 5 branches **dans cet ordre** : R1, R3, R2, R4, R5. Chaque partie a besoin des précédentes pour que ses tests passent.

Chaque personne fait ceci (exemple pour Fatiha ; adaptez le nom du zip et la branche) :

```bash
git clone https://github.com/yasmine-23/IA-Agent-Order-Tracker.git
cd IA-Agent-Order-Tracker
git switch feature/odoo-infra
unzip ../1_Fatiha_R1_odoo.zip -d /tmp/paquet
cp -r /tmp/paquet/1_Fatiha_R1_odoo/bullman-support-agent/. .
git add -A
git status                         # uniquement VOS fichiers (voir equipe/MISSION_<prénom>.md)
git commit -m "R1: import du paquet Fatiha (Odoo et infra)"
git push
```

Pour Firas, la partie R5 est dans `5_Firas_R5_gerant_et_socle/R5_firas/bullman-support-agent/`, à copier sur la branche `feature/manager-review`.

Ensuite Firas, sur GitHub, ouvre et fusionne une Pull Request par branche, **dans l'ordre** :
1. `feature/odoo-infra` ;
2. `feature/guardrails` ;
3. `feature/channels` ;
4. `feature/ai-agent` ;
5. `feature/manager-review`.

Une fois tout fusionné, **tout le monde** se met à jour :

```bash
git switch <ma-branche>
git pull origin main               # le projet COMPLET est maintenant sur votre branche
node --test tests/js/*.test.js     # 185 tests verts = assemblage réussi
```

Firas active **maintenant** la protection de `main` dans **Settings → Branches → Add branch protection rule** :
- *Require a pull request before merging*, avec 1 approbation ;
- *Require status checks to pass* (la CI `ci`) ;
- *Do not allow bypassing*.

---

## 3. Tout le monde : récupérer le projet (une seule fois)

```bash
git clone https://github.com/yasmine-23/IA-Agent-Order-Tracker.git
cd IA-Agent-Order-Tracker
git switch <ma-branche>            # ex. : git switch feature/odoo-infra
cp .env.example .env               # .env est ignoré par Git : il ne sera jamais poussé
```

Puis installez gitleaks pour que le scan vérifie aussi l'historique : https://github.com/gitleaks/gitleaks (sur Windows : `winget install gitleaks`).

---

## 4. La routine de chaque jour (identique pour tout le monde)

```bash
# 1. Se mettre à jour avec le travail des autres
git switch <ma-branche>
git pull                            # mes derniers changements
git pull origin main                # ce qui a été fusionné dans main

# 2. Travailler…  (modifier SES fichiers, voir TEAM.md)

# 3. Si j'ai modifié n8n/code/ ou prompts/ : régénérer les workflows
python3 n8n/build_workflows.py      # = make workflows

# 4. Vérifier AVANT de commiter
node --test tests/js/*.test.js      # = make test-js (doit être 100 % vert)
bash scripts/scan_secrets.sh        # = make scan    (doit être vert)

# 5. Commiter
git status                          # relire la liste : pas de .env, pas de clé, pas de capture
git add <fichiers précis>           # éviter « git add . » si vous n'êtes pas sûr
git commit -m "R1: <ce que j'ai fait, en une phrase>"

# 6. Pousser sur MA branche
git push
```

Puis, sur GitHub :
1. ouvrez **Pull requests → New pull request**, avec base `main` et compare `<ma-branche>` ;
2. décrivez en 3 lignes : ce qui change, comment c'est testé, et les ID d'exécution n8n s'il y en a. Ajoutez `Refs #<numéro de votre ticket>`, ou `Closes #<numéro>` pour la PR qui termine le ticket ;
3. ajoutez votre **binôme** comme *Reviewer*.

La fusion se fait quand la CI est verte et que le binôme a approuvé.

**Binômes de relecture** :
- Fatiha ↔ Sara ;
- Yasmine ↔ Firas ;
- Takwa ↔ Sara.

---

## 5. Commandes par personne

### Fatiha (R1, branche `feature/odoo-infra`)
```bash
git switch feature/odoo-infra && git pull && git pull origin main
make up && make odoo-init && make seed          # (WSL / macOS / Linux)
make odoo-test                                  # 0 failed
node --test tests/js/contracts.test.js
bash scripts/scan_secrets.sh
git add docker-compose.yml odoo/ scripts/seed_odoo.py scripts/odoo_api_key.py fixtures/orders/ n8n/code/lib/lookup.js
git commit -m "R1: module Odoo vérifié en Docker, fixtures régénérées"
git push
```
⚠️ La clé `ro_…` de `make api-key` va **uniquement** dans n8n. Ne lancez pas `git add` sur une sortie de terminal qui la contient.

### Yasmine (R2, branche `feature/channels`)
```bash
git switch feature/channels && git pull && git pull origin main
make tunnel                                     # ngrok
python3 n8n/build_workflows.py && bash scripts/n8n_import.sh
node --test tests/js/channels_manager.test.js
bash scripts/scan_secrets.sh
git add n8n/code/lib/channels.js n8n/code/nodes/main_norm_*.js n8n/build_workflows.py n8n/workflows/ docs/SETUP_CANAUX.md
git commit -m "R2: canaux WhatsApp et Telegram testés, webhook vérifié"
git push
```
⚠️ Ne commitez jamais une capture de la page Meta ou de `getUpdates` : les jetons y sont visibles.

### Sara (R3, branche `feature/guardrails`)
```bash
git switch feature/guardrails && git pull && git pull origin main
node --test tests/js/guard.test.js
make test-sql
python3 n8n/build_workflows.py                  # si guard.js ou messages.js a changé
bash scripts/scan_secrets.sh
git add n8n/code/lib/guard.js n8n/code/lib/messages.js tests/js/guard.test.js db/agent_schema.sql tests/sql/ n8n/workflows/
git commit -m "R3: 60 phrases clients ajoutées, mots-clés enrichis"
git push
```
⚠️ Les phrases de test doivent être **inventées** ou anonymisées : jamais de vrai nom, numéro ou e-mail (seulement `@example.com`).

### Takwa (R4, branche `feature/ai-agent`)
```bash
git switch feature/ai-agent && git pull && git pull origin main
node --test tests/js/verifier.test.js tests/js/agent.test.js
python3 n8n/build_workflows.py                  # si prompts/ ou lib/ a changé
bash scripts/scan_secrets.sh
git add prompts/ n8n/code/lib/verifier.js n8n/code/lib/agent.js n8n/code/lib/templates.js fixtures/llm_outputs/ tests/js/ n8n/workflows/
git commit -m "R4: prompt v2, 5 vraies sorties Groq ajoutées aux tests"
git push
```
⚠️ Les sorties du modèle enregistrées dans `fixtures/llm_outputs/` ne doivent contenir aucune clé (`gsk_…`). Le scan le vérifie.

### Firas (R5, branche `feature/manager-review`)
```bash
git switch feature/manager-review && git pull && git pull origin main
node --test tests/js/channels_manager.test.js
ODOO_TEST_KEY=<clé ro_ fournie à l'oral par Fatiha> make test-sim    # ne pas l'écrire dans un fichier
bash scripts/scan_secrets.sh
git add n8n/code/lib/manager.js n8n/code/nodes/mgr_*.js tests/integration/ tests/TEST_LOG.simulateur.md docs/
git commit -m "R5: tests H1 à H5 dans n8n, journal de tests rempli"
git push
```
Firas fusionne aussi les PR approuvées, et vérifie la CI et la checklist Devpost avant la soumission.

---

## 6. Récupérer le travail des autres et gérer un conflit

```bash
git switch <ma-branche>
git pull origin main
# s'il y a un conflit, Git affiche les fichiers concernés :
git status
# ouvrir chaque fichier, garder les bonnes lignes, supprimer <<<<<<<, ======= et >>>>>>>
# cas particulier : un conflit dans n8n/workflows/*.json se règle en régénérant
python3 n8n/build_workflows.py
git add <fichiers corrigés>
git commit -m "Fusion de main dans <ma-branche>"
git push
```

Pour limiter les conflits, chacun ne modifie **que ses fichiers** (voir `TEAM.md`). Pour un fichier commun (`Makefile`, `README.md`, `contracts/`), prévenez le groupe avant.

---

## 7. Ce qu'il ne faut JAMAIS pousser

| Interdit | Pourquoi |
|---|---|
| `.env` | il contient des mots de passe (déjà ignoré par `.gitignore`) |
| une clé Groq `gsk_…`, Odoo `ro_…`, un jeton WhatsApp `EAA…`, un jeton Telegram `123456:ABC…`, un authtoken ngrok | **disqualification** au hackathon |
| des captures d'écran de n8n Credentials, de Meta ou de `getUpdates` | les jetons y sont visibles |
| de vraies données clients (nom, téléphone, e-mail réel) | RGPD ; on n'utilise que `@example.com` |
| un export n8n fait à la main depuis l'interface | utilisez `n8n/build_workflows.py` |

**Si un secret a été poussé par erreur** :
1. **révoquez-le immédiatement**, sur le site du fournisseur (Groq, Meta, @BotFather `/revoke`, ngrok, ou `make api-key` pour une nouvelle clé Odoo) ;
2. prévenez Firas ;
3. supprimer le fichier ne suffit pas, car le secret reste dans l'historique Git. Il faut nettoyer l'historique (par exemple avec `git filter-repo`) puis forcer le push. Faites-le à deux, jamais seul.

---

## 8. Aide-mémoire

| Je veux… | Commande |
|---|---|
| voir sur quelle branche je suis | `git branch --show-current` |
| voir ce que j'ai modifié | `git status` puis `git diff` |
| annuler une modification non commitée | `git restore <fichier>` |
| retirer un fichier ajouté par erreur (avant le commit) | `git restore --staged <fichier>` |
| corriger le message du dernier commit (pas encore poussé) | `git commit --amend -m "nouveau message"` |
| voir l'historique | `git log --oneline --graph -15` |
| mettre de côté mon travail un instant | `git stash` puis `git stash pop` |
