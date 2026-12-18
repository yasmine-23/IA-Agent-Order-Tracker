## [R1] Odoo de test et lecture sécurisée des commandes (Fatiha)

**Branche** : `feature/odoo-infra` · **Relecture** : Sara · **Priorité** : 🔴 bloquante (tout le monde attend ce ticket)
**Guides** : `equipe/DEMARRAGE_Fatiha.md`, `equipe/MISSION_Fatiha.md`

### Objectif
Un Odoo 20 de test reproductible avec 10 commandes fictives, et une clé API **en lecture seule** branchée dans n8n.

### Tâches
- [ ] Outils installés (Docker, WSL, Node 22, Python, make, gitleaks)
- [ ] Paquet `1_Fatiha_R1_odoo` poussé sur `feature/odoo-infra` (assemblage)
- [ ] `.env` rempli (mots de passe, `USER_KEY_SALT`, `N8N_ENCRYPTION_KEY`)
- [ ] `make up`, `make odoo-init`, `make seed` réussis avec les **images Docker officielles**
- [ ] Mot de passe `admin` d'Odoo changé
- [ ] `make odoo-test` : 0 failed
- [ ] `make api-key`, puis clé collée dans le Credential n8n `Odoo API (bearer)`
- [ ] Appels `curl` vérifiés : bonne paire = contrat ; mauvaise paire = `null` ; `search_read` = `[]` ; `write` = refusé
- [ ] Groupe prévenu : « Odoo et la clé sont prêts »
- [ ] T3, T13 et T14 joués dans n8n, avec leurs ID d'exécution dans `docs/TEST_LOG.md`
- [ ] Écran Odoo « Suivi client (agent SAV) » prêt pour la vidéo

### Critères de fin
Démarrage sur une machine vierge en moins de 15 min, 7 tests Odoo verts, `node --test tests/js/contracts.test.js` vert, PR relue par Sara.
