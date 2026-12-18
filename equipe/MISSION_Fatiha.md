# Mission de Fatiha : R1, Odoo et infrastructure

**Branche** : `feature/odoo-infra` · **Binôme de relecture** : Sara · **Ordre** : vous commencez EN PREMIER (vous débloquez tout le monde).

## Vos fichiers (paquet `1_Fatiha_R1_odoo.zip`)
- `docker-compose.yml`, `odoo/odoo.conf`, `db/init/01-create-roles.sh`
- `odoo/addons/bullman_support/` : module Odoo (champs de suivi, groupe API, méthode `bullman_order_lookup`, 7 tests)
- `scripts/seed_odoo.py` (10 commandes fictives) et `scripts/odoo_api_key.py` (clé en lecture seule)
- `n8n/code/lib/lookup.js` et les nœuds `main_after_odoo.js`, `main_after_lock.js`
- `fixtures/orders/S00001…S00010.json` (sorties réelles de la méthode Odoo) et `tests/js/contracts.test.js`

## Pour rendre le projet fonctionnel
1. **J0 matin**, sur votre machine (WSL sous Windows) : `cp .env.example .env`, remplir les mots de passe et `USER_KEY_SALT` (`openssl rand -hex 16`), puis `make up`, `make odoo-init` et `make seed`.
2. Ouvrir http://localhost:8069 (`admin` / `admin`) et **changer le mot de passe admin** tout de suite.
3. `make odoo-test` : vous devez obtenir `0 failed, 0 error(s)`.
4. `make api-key` : copier la clé `ro_…` dans n8n, Credential **Odoo API (bearer)** (Header Auth : `Authorization` = `bearer ro_…`). Ne la mettez ni dans un fichier, ni dans un message, ni sur une capture. Transmettez-la à l'oral à Firas pour `make test-sim`.
5. Vérifier l'API avec `curl` (commandes dans `TEAM.md`, section R1) : bonne paire, mauvaise paire, `search_read` vide, `write` refusé.
6. **Point à valider (pas testé en Docker)** : `make odoo-init` et `make seed` avec l'image officielle `odoo:20.0`. Si l'image refuse `with_demo` dans `odoo.conf`, remplacez-le par `--without-demo=True` dans la commande `odoo-init` du `Makefile`.
7. Si vous modifiez le seed, régénérez les fixtures (commande `curl` dans `TEAM.md`) et relancez `node --test tests/js/*.test.js`. Les tests de Takwa et Firas utilisent ces fichiers.
8. Pour la vidéo : préparer l'écran Odoo d'une livraison, onglet « Suivi client (agent SAV) ».

## Critères de fin
- `make up`, `odoo-init` et `seed` fonctionnent sur une machine vierge en moins de 15 min ;
- 7 tests Odoo verts ;
- `contracts.test.js` vert ;
- la clé est dans n8n et T3, T13, T14 sont notés dans `docs/TEST_LOG.md`.

**Vous bloquez** Yasmine (Credentials n8n) et Firas (`make test-sim`) : prévenez le groupe dès que la clé est dans n8n.
