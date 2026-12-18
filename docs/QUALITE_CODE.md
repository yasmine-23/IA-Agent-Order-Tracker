# Qualité du code : où trouver chaque critère

Cette page relie chaque critère d'évaluation au code du dépôt (fichier et ligne), pour que le correcteur puisse vérifier directement.

| Critère | Où le voir | Résumé |
|---|---|---|
| Branches | `feature/*`, `fix/*`, `docs/*` | 1 branche par rôle, 1 branche par correctif |
| Commits et `main` | PR #6 à #17 | `main` reçoit le travail par Pull Request, avec CI depuis la PR #10 |
| DRY | `n8n/code/lib/`, `n8n/build_workflows.py`, `messages.js` | Une seule source pour le code, les messages et les réglages |
| KISS | `guard.js`, `contracts/` | Mots-clés et regex plutôt qu'un modèle ; modules courts à rôle unique |
| Idempotence | `db/agent_schema.sql`, `manager.js`, `seed_odoo.py` | Rejouer une opération ne change rien |
| Héritage | `odoo/addons/bullman_support/models/` | `_inherit` des modèles Odoo, `TransactionCase` |
| Encapsulation | `module.exports` des modules JS, méthodes `_` en Python | API publique réduite, détails internes cachés |
| Méthodes statiques / de classe | `@api.model`, `@classmethod` | Méthodes appelées sans instance |
| Tableaux d'objets et chaînage | `guard.js`, `verifier.js`, `channels.js` | Listes d'objets parcourues par `.map().filter().join()` |
| Tests | `tests/`, CI `.github/workflows/ci.yml` | 185 tests JS, tests SQL, 7 tests Odoo, 20 scénarios |

---

## 1. Branches, commits et `main`

- **Une branche par rôle** : `feature/odoo-infra` (R1), `feature/channels` (R2), `feature/guardrails` (R3), `feature/ai-agent` (R4), `feature/manager-review` (R5).
- **Une branche par correctif** : `fix/verifier-dates-fr`, `fix/test-sim-date-t2`, `fix/webhook-url-local`, `docs/mise-a-jour-readme`.
- **`main` reçoit le travail par Pull Request** (PR #6 à #17). Depuis la PR #10, qui a ajouté la CI, chaque PR la passe : tests JS, workflows à jour, scan de secrets (`.github/workflows/ci.yml`).
- **Messages de commit préfixés par le rôle** (`R3: …`, `R4: …`) ou le domaine (`Docs : …`, `Vérificateur : …`), pour savoir qui a fait quoi.

## 2. DRY (Don't Repeat Yourself)

- **Une seule source pour le code des workflows** : le code vit dans `n8n/code/lib/*.js`, et `n8n/build_workflows.py` le recopie dans les nœuds n8n. On ne modifie jamais le code dans l'éditeur n8n ; un test de la CI vérifie que les workflows exportés sont à jour.
- **Une seule source pour les textes** : tous les messages fixes sont dans `n8n/code/lib/messages.js` (`FIXED`), lus par la fonction `fixed(key)`, qui refuse toute clé inconnue.
- **Une seule source pour les réglages** : `n8n/code/lib/settings.js` (`loadSettings`) lit toutes les variables d'environnement au même endroit.
- **Des contrats partagés** : `contracts/*.schema.json` décrivent une seule fois le format des données échangées entre les rôles ; `tests/js/contracts.test.js` vérifie les données de test contre ces schémas.
- **Des intentions déclarées une seule fois** : `KEYWORDS`, `PRIORITY` et `SENSITIVE` dans `guard.js` ; l'ajout d'une phrase de test ne demande qu'une ligne dans `CASES` ou `REAL_PHRASES` (`tests/js/guard.test.js`).

## 3. KISS (Keep It Simple, Stupid)

- **Tri par mots-clés et regex** (`guard.js`) plutôt que par un modèle : le comportement est prévisible, testable et gratuit. Le modèle n'est appelé que pour rédiger une réponse de suivi.
- **Le modèle n'a aucun outil** : il reçoit la commande lue par le code et rend un JSON (`agent.js`, `prompts/system_v1.md`).
- **Un module = un rôle** : `guard.js` (tri), `lookup.js` (Odoo), `agent.js` (modèle), `verifier.js` (contrôle des faits), `manager.js` (gérant), `channels.js` (canaux).
- **Règle de décision simple** : en cas de doute, la demande part vers un humain.

## 4. Idempotence

Rejouer la même opération ne produit pas de nouvel effet.

| Situation | Mécanisme | Fichier |
|---|---|---|
| Un webhook reçu deux fois | `INSERT … ON CONFLICT (msg_id) DO NOTHING` sur `processed_msg`, puis le doublon est ignoré | `db/agent_schema.sql` (fonction `agent.begin_turn`) |
| Le schéma SQL relancé | `CREATE TABLE IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION` | `db/agent_schema.sql` |
| Le gérant clique deux fois sur ✅ | « Le cas est déjà traité. Rien n'a été envoyé. » | `n8n/code/lib/manager.js` |
| Le seed Odoo relancé | refuse de recréer les commandes S00001 à S00010 si elles existent | `scripts/seed_odoo.py` |
| La purge lancée plusieurs fois | ne supprime que ce qui dépasse la durée de conservation | `agent.purge()` dans `db/agent_schema.sql` |
| Les workflows régénérés | même code source → même JSON (vérifié par la CI) | `n8n/build_workflows.py` |

Tests : `tests/js/guard.test.js` (« doublon de webhook : ignoré »), `tests/js/channels_manager.test.js` (décisions du gérant), `tests/sql/test_agent_schema.sql`.

## 5. Héritage

- **Héritage de modèles Odoo** : `SaleOrder(models.Model)` avec `_inherit = "sale.order"` (`odoo/addons/bullman_support/models/sale_order.py`) et `StockPicking(models.Model)` avec `_inherit = "stock.picking"` (`models/stock_picking.py`). Le module ajoute des champs et des méthodes aux modèles d'Odoo sans modifier Odoo.
- **Héritage de classe de test** : `TestOrderLookup(TransactionCase)` appelle `super().setUpClass()` (`odoo/addons/bullman_support/tests/test_order_lookup.py`).

## 6. Encapsulation

- **Modules JavaScript** : chaque fichier de `n8n/code/lib/` n'exporte que son API publique par `module.exports` ; les fonctions internes ne sont pas exportées. Exemples : `verifier.js` cache `dateParts`, `stripSpans` et `parseAmount` et expose `verify` ; `guard.js` cache `wordCount` et expose `classify` et `decide`.
- **Accès contrôlé aux messages** : `fixed(key)` dans `messages.js` est le seul moyen de lire un texte, et lève une erreur sur une clé inconnue.
- **Méthodes internes Python** : préfixe `_` (`_bullman_contract`, `_local_dt`, `_iso` dans `sale_order.py`).
- **Données protégées par la base** : n8n n'écrit jamais directement dans les tables. Il passe par des fonctions SQL (`agent.begin_turn`, `agent.record_lookup`…), qui reçoivent un argument encodé en base64 (`sqlArg` dans `settings.js`).
- **Accès Odoo limité** : la clé API est en lecture seule et ne peut appeler que `bullman_order_lookup` (n° de commande + e-mail obligatoires).
- **Classes** : en JavaScript, `Simulator` (`tests/integration/simulator.js`) garde l'état du workflow simulé dans ses attributs ; en Python, `Workflow` (`n8n/build_workflows.py`) garde ses nœuds et connexions.

## 7. Méthodes statiques et de classe

- `@api.model` sur `bullman_order_lookup` (`sale_order.py`) : méthode de modèle appelée sans enregistrement, comme une méthode statique.
- `@classmethod setUpClass` dans `test_order_lookup.py` : préparation des données une seule fois pour toute la classe de tests.

## 8. Tableaux d'objets et chaînage de méthodes

- **Tableaux d'objets** : commandes et colis (`order.shipments[]`, `order.lines[]`), index du vérificateur (`buildIndex` dans `verifier.js` : `dates`, `tracking`, `urls`…), cas de tests (`CASES` et `REAL_PHRASES` dans `guard.test.js`).
- **Chaînage de méthodes** : par exemple, dans `verifier.js`, `Object.keys(MONTHS).sort(…).join('|')` ; dans `settings.js`, `.split(',').map(…).filter(Boolean)` ; dans `guard.js`, `normalizeForMatch` enchaîne `.normalize().replace().replace().toLowerCase().replace().trim()`.

## 9. Tests et intégration continue

| Niveau | Où | Nombre |
|---|---|---|
| Unitaires JS | `tests/js/` (`make test-js`) | 185 |
| Base de données | `tests/sql/` (`make test-sql`) | tests du schéma `agent` |
| Module Odoo | `odoo/addons/bullman_support/tests/` | 7 |
| Scénarios bout en bout | `tests/integration/` (`make test-sim`) | 20 |
| Tests réels dans n8n | `docs/TEST_LOG.md` | journal avec résultats |

La CI GitHub (`.github/workflows/ci.yml`) relance les tests, vérifie que les workflows exportés sont à jour et cherche des secrets à chaque push et à chaque Pull Request.
