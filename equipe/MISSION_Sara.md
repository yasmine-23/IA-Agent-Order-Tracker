# Mission de Sara : R3, garde-fous amont et base « agent »

**Branche** : `feature/guardrails` · **Binôme** : vous relisez Fatiha et Takwa · **Ordre** : autonome dès J0 (ni Odoo ni n8n nécessaires au début).

## Vos fichiers (paquet `3_Sara_R3_garde-fous.zip`)
- `db/agent_schema.sql` : tables et fonctions (limiteur 5, 30 puis 1440 min, verrou après 3 échecs, mémoire de 8 messages, cas, boîte d'envoi, purge) ; `tests/sql/test_agent_schema.sql`
- `n8n/code/lib/guard.js` (regex, mots-clés FR/EN, machine à états) et `messages.js` (messages FIXES)
- les nœuds `main_guard.js` et `main_end_turn.js` (journal SANS texte de conversation)
- `tests/js/guard.test.js` (63 tests)

## Pour rendre le projet fonctionnel
1. **J0** : `node --test tests/js/guard.test.js` et `make test-sql` doivent être tout verts.
2. **Avec le Marketing** : récolter au moins **60 vraies formulations** de clients, FR et EN : suivi, retard, remboursement, colère, panne, fautes de frappe, langage SMS.
   - Ajouter chacune dans `guard.test.js` avec l'intention attendue.
   - Lancer le test. S'il échoue, enrichir `KEYWORDS` dans `guard.js`.
   - **Toujours le test d'abord, le mot-clé ensuite.** Des mots ambigus comme « avoir », « remise » ou « toujours pas » ont déjà causé des faux positifs.
3. Faire relire les textes de `messages.js` par le Marketing (ton, longueur, aucune promesse, aucune date).
4. **J2**, dans n8n : T4 (e-mail manquant), T5 (injection : vérifier dans Executions qu'**aucun** nœud Odoo n'a tourné), T8, T9, T11 (7 messages en une minute), T14 (3 mauvais e-mails), puis le workflow « 3. Purge et rappels ».
5. Mesurer le taux d'erreur de classification sur vos phrases et l'envoyer à Firas pour `docs/devpost/RESPONSIBLE_AI.md`.
6. Après chaque changement de `guard.js` ou `messages.js` : `python3 n8n/build_workflows.py`, puis commiter aussi `n8n/workflows/`.

## Critères de fin
- au moins 60 phrases réelles classées sans erreur ;
- une injection donne zéro recherche Odoo et zéro appel au modèle ;
- le 7e message par minute est bloqué, avec **une seule** alerte au gérant ;
- la purge est vérifiée ;
- T4, T5, T8, T9, T11 et T14 sont notés avec leur ID d'exécution n8n.
