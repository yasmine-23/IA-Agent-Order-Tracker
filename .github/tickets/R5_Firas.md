## [R5] Boucle gérant, qualité, sécurité et livrables Devpost (Firas)

**Branche** : `feature/manager-review` · **Relecture** : Yasmine · **Priorité** : 🔴 crée le dépôt et fait l'assemblage
**Guides** : `equipe/DEMARRAGE_Firas.md`, `equipe/MISSION_Firas.md`, `GIT_GUIDE.md`

### Objectif
Le contrôle humain est réel et prouvé, le dépôt ne contient aucun secret, et tous les livrables Devpost sont prêts.

### Tâches
- [ ] Dépôt GitHub créé, socle poussé sur `main`, 5 branches créées, équipe invitée
- [ ] Assemblage fusionné dans l'ordre R1, R3, R2, R4, R5 ; protection de `main` activée
- [ ] 5 tickets créés (`bash scripts/create_tickets.sh`)
- [ ] Chronométrage « avant » avec le Marketing (20 demandes)
- [ ] Bot Telegram **gérant** créé ; `TELEGRAM_MANAGER_CHAT_ID` et `TELEGRAM_MANAGER_USER_ID` renseignés
- [ ] `make test-sim` : 20 scénarios verts
- [ ] H1 (refus = rien n'est envoyé), H2 (texte du gérant), H3 (double clic), H4 (inconnu ignoré), H5 et H6 joués dans n8n, avec leurs ID
- [ ] `docs/TEST_LOG.md` complet avec les ID d'exécution de toute l'équipe
- [ ] Documents Devpost finalisés en anglais (valeurs entre crochets remplies)
- [ ] Vidéo de 3 min au plus, avec le **refus du gérant visible** et aucune clé à l'écran
- [ ] `make scan` vert, CI verte, `SECURITY_ALLOWLIST` vidée, checklist du README cochée

### Critères de fin
Les 4 décisions du gérant sont prouvées, la CI est verte, la soumission Devpost est complète, PR relue par Yasmine.
