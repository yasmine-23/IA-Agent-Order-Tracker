# Ce qui a déjà été vérifié (16/12/2026) et ce qui reste à tester

## Vérifié sur de vrais logiciels

| Élément | Comment | Résultat |
|---|---|---|
| Module Odoo `bullman_support` | installé sur **Odoo 20.0** (sources officielles, branche 20.0) + PostgreSQL 16 | installation sans erreur ; **7 tests Odoo OK** |
| Seed et clé API | `seed_odoo.py` puis `odoo_api_key.py` dans `odoo shell` | 10 commandes créées ; clé `ro_…` générée |
| API JSON-2 | appels `curl` réels | contrat renvoyé ; mauvaise paire = `null` ; `search_read` direct = `[]` ; `write` = AccessError |
| Base `agent` | script d'init sur un cluster PostgreSQL vierge + tests SQL | rôles, bases et schéma créés ; tous les tests SQL OK |
| Code des nœuds | 124 tests Node (`node --test`) | OK (185 tests au 18/12/2026, après l'ajout des 60 phrases clients et du correctif des dates) |
| Workflows exportés | simulateur : vrais nœuds Code, vraies expressions, vraie base `agent`, vrai Odoo | **20 scénarios OK** |
| **Images Docker officielles** (18/12/2026, R5, PC Windows 10 + WSL 2 + Docker Desktop) | `odoo-init`, `seed`, `api-key`, schéma `agent`, `make import` avec `odoo:20.0`, `postgres:17`, `n8nio/n8n:2.50.14` | base « bullman » et module installés ; 10 commandes ; 3 Credentials et 3 workflows importés ; `make test-sim` **20/20**, tests SQL OK |
| **n8n 2.50.14 réel** | import des Credentials et des workflows en ligne de commande, publication, appels HTTP réels | voir ci-dessous |

Tests faits dans le **vrai n8n 2.50.14** (avec ses task runners), sur le workflow « 1. Messages clients » :
- chat de test : suivi S00002 → réponse vérifiée « 15 sur 15 OK » ; injection → transfert sans recherche ; mauvais e-mail → introuvable ; remboursement → cas H ; date dépassée (S00009) → aucune date ;
- webhook WhatsApp GET : 200 + challenge avec le bon jeton, 403 sinon ;
- webhook WhatsApp POST : **signature HMAC valide → traité** (lecture du corps brut dans le task runner OK) ; **signature fausse → rejeté** ;
- `USE_MODEL=true` sans accès à Groq → message fixe + cas H « modèle indisponible », sans plantage ; envoi Telegram en échec → le workflow continue.

## Pas encore testé (réseau fermé dans l'environnement de construction)

Ces tests sont à faire par l'équipe, dans n8n, et à noter dans `docs/TEST_LOG.md` :

- **Groq réel** (R4) : qualité des réponses du modèle, respect du format JSON, taux de blocage par le vérificateur. Si de bonnes réponses sont bloquées, ajuster d'abord le prompt.
- **Telegram réel** (R2, R5) : déclencheurs (webhook enregistré à l'activation), boutons inline, réponse au message d'un cas, accusé de réception des boutons.
- **WhatsApp réel** (R2) : envoi, boutons interactifs, fenêtre de 24 h, jeton d'utilisateur système.
- ~~**Images Docker** (R1)~~ : validé le 18/12/2026 (voir le tableau ci-dessus). Remarque : sur une base PostgreSQL créée **avant** la fusion de R3, le schéma `agent` doit être appliqué à la main : `docker compose exec -T db psql -U agent -d agent -f /schema/agent_schema.sql`.
- Workflows « 2. Décisions du gérant » et « 3. Purge et rappels » dans le vrai n8n. Leur logique est couverte par le simulateur (H1 à H5), mais leur activation demande l'accès réel à Telegram.
