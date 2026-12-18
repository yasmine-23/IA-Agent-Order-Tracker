## [R2] Canaux WhatsApp, Telegram et chat, et workflows n8n (Yasmine)

**Branche** : `feature/channels` · **Relecture** : Firas · **Priorité** : 🔴 bloquante pour les tests dans n8n
**Guides** : `equipe/DEMARRAGE_Yasmine.md`, `equipe/MISSION_Yasmine.md`, `docs/SETUP_CANAUX.md`

### Objectif
Les 3 canaux reçoivent et envoient des messages, et les 3 workflows sont importés et actifs dans n8n.

### Tâches
- [ ] Paquet `2_Yasmine_R2_canaux` poussé sur `feature/channels` (assemblage)
- [ ] Compte ngrok avec domaine de dev fixe, et `make tunnel`
- [ ] Bot Telegram **client** créé
- [ ] Application Meta : numéro de test, **5 numéros de l'équipe** autorisés, Phone number ID
- [ ] Utilisateur système Meta avec **jeton permanent**
- [ ] 6 Credentials créés dans n8n, avec les noms exacts
- [ ] `make import`, puis les 3 workflows **actifs**
- [ ] Webhook Meta vérifié (`/webhook/whatsapp`), champ `messages` abonné, `WHATSAPP_APP_SECRET` renseigné
- [ ] T1 (chat), T7 (vocal), T15 (WhatsApp avec boutons Oui/Non) et T18 (vérification du webhook) dans `docs/TEST_LOG.md`
- [ ] URL du chat du jury envoyée à l'équipe et testée depuis la 4G

### Critères de fin
Les 3 canaux répondent, une signature WhatsApp fausse est rejetée, les exports `n8n/workflows/` sont à jour, PR relue par Firas.
