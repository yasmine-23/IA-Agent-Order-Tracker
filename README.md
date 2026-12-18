# Bullman Support Agent — HETIC 2026 « AI Agents for Founders »

> **EN summary.** A WhatsApp customer-support agent for Bullman Equipment, an equipment seller running on Odoo. It answers "where is my order?" from the customer's Odoo order. **Code checks every fact before sending.** A human decides everything sensitive on Telegram, and can accept, rewrite or refuse each draft. The stack is 100 % free: Odoo Community, n8n Community, Groq free tier with open-weight `gpt-oss-120b`, WhatsApp through the 360dialog test sandbox (or Meta's test number), Telegram and ngrok free. Devpost documents are in English in [`docs/devpost/`](docs/devpost/).

**Tâche en une phrase** : un agent IA qui répond sur WhatsApp aux questions SAV des clients de Bullman Equipment à partir de leur commande Odoo, vérifie chaque fait par code avant l'envoi, et laisse un humain décider de tout ce qui est sensible.

## Architecture

```mermaid
flowchart LR
    C[Client<br/>WhatsApp · Telegram · Chat de test] -->|message| N[n8n<br/>normalisation]
    N --> G[Garde-fous par CODE<br/>limiteur · regex · mots-clés]
    G -->|sensible / injection / doute| H[Cas Telegram<br/>gérant]
    G -->|n° de commande + e-mail| O[(Odoo 20<br/>méthode lecture seule<br/>double facteur)]
    O --> A[LLM Groq gpt-oss-120b<br/>T=0 · sans outil]
    A --> V{Vérificateur<br/>par CODE}
    V -->|1 fait non traçable| H
    V -->|tous les faits OK + preuve| S[Envoi par code<br/>+ Satisfait ? Oui/Non]
    S -->|Non + raison| D[Brouillon IA] --> H
    H -->|OUI / texte / NON| M[Décision du gérant<br/>seul chemin d'envoi d'un brouillon]
    M --> C
```

Le détail est dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), la répartition de l'équipe dans [`TEAM.md`](TEAM.md) et les contrats de données dans [`contracts/`](contracts/).

## Installation pas à pas (jury compris, sans rien payer)

**Prérequis** : Docker et Docker Compose, Node 22, Python 3.11 ou plus, `make`. Comptes gratuits : [Groq](https://console.groq.com) (sans carte bancaire), Telegram, et [ngrok](https://ngrok.com) seulement pour WhatsApp.

```bash
git clone https://github.com/yasmine-23/IA-Agent-Order-Tracker.git && cd IA-Agent-Order-Tracker
cp .env.example .env              # remplir les mots de passe et USER_KEY_SALT (openssl rand -hex 16)
make up                           # PostgreSQL + Odoo 20 + n8n 2.50
make odoo-init                    # base Odoo « bullman » + module bullman_support
make seed                         # 10 commandes FICTIVES (clients @example.com)
make api-key                      # clé Odoo LECTURE SEULE, affichée une fois -> n8n uniquement
```

1. Ouvrez n8n sur http://localhost:5678 et créez le compte propriétaire local.
2. Créez les Credentials décrits dans [`docs/SETUP_CANAUX.md`](docs/SETUP_CANAUX.md). Pour le jury, `Postgres agent`, `Odoo API (bearer)` et `Groq API (bearer)` suffisent ; ajoutez les Telegram pour voir la boucle gérant.
3. Lancez `make import`, puis activez les workflows **1. Messages clients** et **2. Décisions du gérant**.
4. Ouvrez le nœud « Chat de test (jury) » et copiez son URL de chat public. Écrivez par exemple « Où est ma commande S00002 ? lucas.bernard@example.com ».

Les scénarios prêts à rejouer sont dans [`docs/devpost/REPRODUCIBLE_EXAMPLE.md`](docs/devpost/REPRODUCIBLE_EXAMPLE.md).

> **Sans clé Groq** : mettez `USE_MODEL=false` dans `.env` (puis `docker compose up -d n8n`). L'agent répond alors avec des gabarits, vérifiés eux aussi par le code.

## Tests

| Commande | Contenu | Réseau ou quota |
|---|---|---|
| `make test-js` | 185 tests : garde-fous, vérificateur, agent (réponses enregistrées), canaux, gérant, contrats | aucun |
| `make test-sql` | limiteur, verrou, mémoire, cas, boîte d'envoi, purge | aucun |
| `make odoo-test` | 7 tests du module Odoo (double facteur, aucune lecture directe, date dépassée) | aucun |
| `make test-sim` | **20 scénarios de bout en bout** sur les workflows exportés, avec le vrai Odoo et la vraie base (Groq, WhatsApp et Telegram simulés) | aucun quota |
| `make scan` | secrets et données personnelles (+ gitleaks) | aucun |

Le journal des tests réels dans n8n, avec les ID d'exécution, est dans [`docs/TEST_LOG.md`](docs/TEST_LOG.md). La correspondance entre les critères d'évaluation (DRY, KISS, idempotence, héritage, encapsulation…) et le code est dans [`docs/QUALITE_CODE.md`](docs/QUALITE_CODE.md). Ce qui a déjà été validé sur Odoo 20.0 et n8n 2.50.14 réels, et ce qui reste à tester avec les vrais comptes, est décrit dans [`docs/VALIDATION.md`](docs/VALIDATION.md).

## Checklist Devpost

- [ ] Page projet en anglais : [`docs/devpost/PROJECT_PAGE.md`](docs/devpost/PROJECT_PAGE.md)
- [x] Vidéo de démo (2 min 38, en français) : [Bullman SAV.mp4 sur Google Drive](https://drive.google.com/file/d/1Hk2DPeEuvqLo6widzrNlKhMwkZ9Zu-di/view?usp=sharing), avec le contrôle humain visible (réponse écrite par la gérante). Déroulé : [`docs/devpost/VIDEO_STORYBOARD.md`](docs/devpost/VIDEO_STORYBOARD.md)
- [x] Accès de test gratuit : ce README, le chat public et l'exemple reproductible
- [x] Dépôt public : code, exports n8n, `docker-compose`, script de données fictives
- [x] Schéma d'architecture : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (Mermaid ; exporter le PNG avec `npx -p @mermaid-js/mermaid-cli mmdc`)
- [ ] AI Disclosure Statement : [`docs/devpost/AI_DISCLOSURE.md`](docs/devpost/AI_DISCLOSURE.md)
- [ ] Time-Saved Report : [`docs/devpost/TIME_SAVED_REPORT.md`](docs/devpost/TIME_SAVED_REPORT.md)
- [x] Human Judgment : [`docs/devpost/HUMAN_JUDGMENT.md`](docs/devpost/HUMAN_JUDGMENT.md)
- [x] Responsible AI : [`docs/devpost/RESPONSIBLE_AI.md`](docs/devpost/RESPONSIBLE_AI.md)
- [x] Exemple reproductible et journal de tests
- [ ] `make scan` vert, `SECURITY_ALLOWLIST` vide, aucune clé dans la vidéo ni sur une capture

## Licences

- Code de ce dépôt : MIT. Module Odoo : LGPL-3.
- Odoo Community : LGPL-3.
- n8n : Sustainable Use License (« source-available », usage interne et non commercial autorisé).
- `gpt-oss-120b` et `gpt-oss-20b` : Apache 2.0.
