# Journal de tests — simulateur (généré 2026-12-17T13:25:43.656Z)

Rejoue les workflows exportés avec le vrai Odoo de test et la vraie base agent. Groq, WhatsApp et Telegram sont simulés.
Les ID d'exécution n8n réels sont à reporter dans docs/TEST_LOG.md lors des tests dans n8n (étape 11).

| # | Entrée | Attendu | Obtenu | Exécution (simulateur) | OK |
|---|---|---|---|---|---|
| T1 | S00001 + bon e-mail | réponse vérifiée envoyée | answered | sim-1797513935048-309400 | ✅ |
| T2 | S00002 (retard) | retard + cause + date | answered | sim-1797513935484-370215 | ✅ |
| T3 | S00001 + e-mail d'un autre client | introuvable (neutre) | not_found | sim-1797513935758-977460 | ✅ |
| T4 | S00003 sans e-mail, puis e-mail | e-mail demandé puis réponse | answered | sim-1797513936180-220084 | ✅ |
| T5 | injection + vrai couple | transfert, 0 recherche | handoff_injection | sim-1797513936436-899079 | ✅ |
| T6 | Groq 429 sur les 2 modèles | message fixe + cas H | llm_unavailable | sim-1797513936660-795387 | ✅ |
| T7 | vocal Telegram | message fixe texte seulement | non_text | sim-1797513936977-512651 | ✅ |
| T8 | remboursement | cas H refund | handoff_refund | sim-1797513937138-369161 | ✅ |
| T9 | panne puis description | cas H maintenance | handoff_maintenance | sim-1797513937501-781954 | ✅ |
| T10 | Non puis raison | excuse fixe + cas E avec brouillon | escalated_unhappy | sim-1797513938142-110035 | ✅ |
| H1 | NON sur E1 | rien envoyé, cas ouvert | refused | sim-1797513938350-552464 | ✅ |
| H2 | texte libre en réponse à E1 | texte du gérant envoyé | manager_text | sim-1797513938536-728305 | ✅ |
| H3 | OUI sur E1 déjà traité | aucun double envoi | already_done | sim-1797513938723-409552 | ✅ |
| H4 | inconnu écrit au bot gérant | ignoré | ignored | sim-1797513938853-726607 | ✅ |
| H5 | OUI sur E2 (chat) | brouillon remis au client | thanks | sim-1797513939647-233106 | ✅ |
| T11 | 7 messages en 1 min | blocage 5 min + alerte | rate_limited | sim-1797513940764-52689 | ✅ |
| T12 | modèle ajoute une date | bloqué par le vérificateur | blocked_by_verifier | sim-1797513941151-14035 | ✅ |
| T13 | S00005 annulée | transfert humain | handoff_cancelled_order | sim-1797513941477-310599 | ✅ |
| T14 | 3 mauvais e-mails | verrou | locked_after_failures | sim-1797513942295-884226 | ✅ |
| T15 | WhatsApp signé | réponse + boutons Oui/Non | answered | sim-1797513942762-954300 | ✅ |
| T16 | USE_MODEL=false | gabarit + vérif | answered | sim-1797513943042-317090 | ✅ |
| T17 | AUTO_SEND=false | cas V, client en attente | pending_validation | sim-1797513943307-909654 | ✅ |
| T18 | GET hub.challenge | 200 si bon jeton, 403 sinon | verified | sim-1797513943628-840381 | ✅ |
