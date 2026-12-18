## [R3] Garde-fous amont et base « agent » (Sara)

**Branche** : `feature/guardrails` · **Relecture** : Fatiha · **Priorité** : 🟠 démarre dès J0, en autonomie
**Guides** : `equipe/DEMARRAGE_Sara.md`, `equipe/MISSION_Sara.md`

### Objectif
Toute demande est triée **par code** avant le modèle, et la base `agent` (limiteur, verrou, mémoire, purge) est fiable.

### Tâches
- [ ] Paquet `3_Sara_R3_garde-fous` poussé sur `feature/guardrails` (assemblage)
- [ ] `node --test tests/js/guard.test.js` et `make test-sql` verts
- [ ] **60 vraies phrases** de clients (FR et EN) récoltées avec le Marketing et ajoutées en tests
- [ ] `KEYWORDS` enrichis jusqu'à ce que tous les tests passent, sans nouveau faux positif
- [ ] Messages fixes (`messages.js`) relus par le Marketing
- [ ] `make workflows` lancé et `n8n/workflows/` commité après chaque changement
- [ ] T4, T5 (0 recherche Odoo), T8, T9, T11 et T14 dans `docs/TEST_LOG.md`
- [ ] Workflow « 3. Purge et rappels » vérifié
- [ ] Taux d'erreur de classification envoyé à Firas (Responsible AI)

### Critères de fin
Au moins 60 phrases classées correctement, injection = zéro recherche, une seule alerte par blocage, PR relue par Fatiha.
