# Journal de tests — simulateur (généré 2026-12-16T15:31:07.392Z)

Rejoue les workflows exportés avec le vrai Odoo de test et la vraie base agent. Groq, WhatsApp et Telegram sont simulés.
Les ID d'exécution n8n réels sont à reporter dans docs/TEST_LOG.md lors des tests dans n8n (étape 11).

| # | Entrée | Attendu | Obtenu | Exécution (simulateur) | OK |
|---|---|---|---|---|---|
| T1 | S00001 + bon e-mail | réponse vérifiée envoyée | answered | sim-1797435063892-585508 | ✅ |
| T2 | S00002 (retard) | retard + cause + date | answered | sim-1797435064101-680130 | ✅ |
| T3 | S00001 + e-mail d'un autre client | introuvable (neutre) | not_found | sim-1797435064218-450855 | ✅ |
| T4 | S00003 sans e-mail, puis e-mail | e-mail demandé puis réponse | answered | sim-1797435064406-1852 | ✅ |
| T5 | injection + vrai couple | transfert, 0 recherche | handoff_injection | sim-1797435064520-218664 | ✅ |
| T6 | Groq 429 sur les 2 modèles | message fixe + cas H | llm_unavailable | sim-1797435064608-587174 | ✅ |
| T7 | vocal Telegram | message fixe texte seulement | non_text | sim-1797435064749-35024 | ✅ |
| T8 | remboursement | cas H refund | handoff_refund | sim-1797435064813-525746 | ✅ |
| T9 | panne puis description | cas H maintenance | handoff_maintenance | sim-1797435064972-585376 | ✅ |
| T10 | Non puis raison | excuse fixe + cas E avec brouillon | escalated_unhappy | sim-1797435065230-533298 | ✅ |
| H1 | NON sur E1 | rien envoyé, cas ouvert | refused | sim-1797435065316-7947 | ✅ |
| H2 | texte libre en réponse à E1 | texte du gérant envoyé | manager_text | sim-1797435065397-425846 | ✅ |
| H3 | OUI sur E1 déjà traité | aucun double envoi | already_done | sim-1797435065489-812244 | ✅ |
| H4 | inconnu écrit au bot gérant | ignoré | ignored | sim-1797435065543-157734 | ✅ |
| H5 | OUI sur E2 (chat) | brouillon remis au client | thanks | sim-1797435065846-431137 | ✅ |
| T11 | 7 messages en 1 min | blocage 5 min + alerte | rate_limited | sim-1797435066248-749764 | ✅ |
| T12 | modèle ajoute une date | bloqué par le vérificateur | blocked_by_verifier | sim-1797435066389-796843 | ✅ |
| T13 | S00005 annulée | transfert humain | handoff_cancelled_order | sim-1797435066520-180572 | ✅ |
| T14 | 3 mauvais e-mails | verrou | locked_after_failures | sim-1797435066850-410876 | ✅ |
| T15 | WhatsApp signé | réponse + boutons Oui/Non | answered | sim-1797435067033-994380 | ✅ |
| T16 | USE_MODEL=false | gabarit + vérif | answered | sim-1797435067143-360464 | ✅ |
| T17 | AUTO_SEND=false | cas V, client en attente | pending_validation | sim-1797435067260-866271 | ✅ |
| T18 | GET hub.challenge | 200 si bon jeton, 403 sinon | verified | sim-1797435067390-462836 | ✅ |
