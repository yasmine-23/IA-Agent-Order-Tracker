# Tests

| Dossier | Quoi | Commande |
|---|---|---|
| `js/` | fonctions pures des nœuds Code (garde-fous, vérificateur, agent, canaux, gérant, contrats) | `make test-js` |
| `sql/` | fonctions de la base `agent` | `make test-sql` |
| `integration/` | simulateur qui exécute les workflows **exportés** (vrai Odoo, vraie base ; Groq, WhatsApp et Telegram simulés) | `ODOO_TEST_KEY=ro_… make test-sim` |
| `TEST_LOG.simulateur.md` | dernier journal produit par le simulateur | généré |

Les tests du module Odoo sont dans `odoo/addons/bullman_support/tests/` (`make odoo-test`).
