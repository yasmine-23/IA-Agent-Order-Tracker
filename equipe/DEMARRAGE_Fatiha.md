# Démarrage de Fatiha (R1 : Odoo et infra)

**Branche** : `feature/odoo-infra` · **Paquet** : `1_Fatiha_R1_odoo.zip`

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
git switch feature/odoo-infra
# copier VOTRE paquet sur votre branche (assemblage, GIT_GUIDE.md section 2 bis)
unzip ~/Téléchargements/1_Fatiha_R1_odoo.zip -d /tmp/paquet
cp -r /tmp/paquet/1_Fatiha_R1_odoo/bullman-support-agent/. .
git add -A && git commit -m "R1: import du paquet Fatiha" && git push
```

Quand Firas a fusionné les 5 branches : `git pull origin main`. Vous avez alors **le projet complet**.

## 2. Lancer le projet (c'est VOUS qui le démarrez pour l'équipe)

```bash
cp .env.example .env
nano .env        # remplir les 4 mots de passe (POSTGRES_*, ODOO_DB_*, N8N_DB_*, AGENT_DB_*)
                 # USER_KEY_SALT=$(openssl rand -hex 16)   N8N_ENCRYPTION_KEY=$(openssl rand -hex 32)
make up          # démarre PostgreSQL, Odoo 20 et n8n (environ 3 min la première fois)
make odoo-init   # crée la base « bullman » et installe le module (environ 3 min)
make seed        # crée les 10 commandes fictives
```

Ouvrez http://localhost:8069 et connectez-vous avec `admin` / `admin`. **Changez ce mot de passe** dans les Préférences.

## 3. À faire EN PREMIER (aujourd'hui, dans cet ordre)

1. `make odoo-test` : vous devez voir `0 failed, 0 error(s)`.
2. Dans Odoo, allez dans Ventes : vous devez voir S00001 à S00010. Ouvrez une livraison : l'onglet « Suivi client (agent SAV) » doit être présent.
3. `make api-key` : copiez la clé `ro_…` dans n8n (http://localhost:5678), Credentials → New → **Header Auth**, nom `Odoo API (bearer)`, Name `Authorization`, Value `bearer ro_…`.
4. Prévenez le groupe : « Odoo et la clé sont prêts ». **Yasmine et Firas attendent ce message.**

## 4. Vérifier que ça marche

```bash
read -rs K        # coller la clé (rien ne s'affiche), puis Entrée
curl -s -X POST localhost:8069/json/2/sale.order/bullman_order_lookup \
  -H "Authorization: bearer $K" -H "X-Odoo-Database: bullman" -H "Content-Type: application/json" \
  -d '{"name":"S00001","email":"camille.martin@example.com"}'
unset K
```

Vous devez recevoir un JSON qui commence par `{"order_ref": "S00001"`. Avec un autre e-mail, vous devez recevoir `null`.

## 5. Si ça bloque

| Problème | Solution |
|---|---|
| `make up` affiche « définir … dans .env » | une variable de `.env` est vide |
| `odoo-init` refuse `with_demo` | dans le `Makefile`, ajoutez `--without-demo=True` à la ligne `odoo-init` et retirez la ligne `with_demo` de `odoo/odoo.conf` |
| le port 8069 ou 5432 est occupé | arrêtez l'autre Odoo ou PostgreSQL de votre machine |
| `seed` dit « existent déjà » | `make reset` (efface tout), puis `make up`, `make odoo-init` et `make seed` |

Votre binôme : **Sara**. Votre suite : `2_LISEZ-MOI_MISSION.md`.
