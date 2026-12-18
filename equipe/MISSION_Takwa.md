# Mission de Takwa : R4, agent IA et vérificateur

**Branche** : `feature/ai-agent` · **Binôme de relecture** : Sara · **Ordre** : tests hors ligne dès J0 ; **vrais appels au modèle seulement quand T1 fonctionne dans n8n** (fin J1 ou J2).

## Vos fichiers (paquet `4_Takwa_R4_ia.zip`)
- `prompts/system_v1.md` (réponse client) et `prompts/draft_unhappy_v1.md` (brouillon pour le gérant)
- `n8n/code/lib/agent.js` (requêtes Groq, lecture, repli, décision), `verifier.js` (**garde-fou central**) et `templates.js` (mode sans modèle)
- les nœuds `main_prepare_agent`, `main_read_primary`, `main_read_fallback`, `main_verify`, `main_prepare_draft`, `main_read_draft`
- `fixtures/llm_outputs/*.json` (réponses enregistrées), `tests/js/verifier.test.js` et `agent.test.js`

## Pour rendre le projet fonctionnel
1. **J0** : créer sa clé Groq gratuite (sans carte bancaire), puis **activer la Zero Data Retention** dans Settings → Data Controls. Créer le Credential `Groq API (bearer)` (`Authorization` = `Bearer gsk_…`) avec Yasmine.
2. `node --test tests/js/verifier.test.js tests/js/agent.test.js` : tout doit être vert. Ces tests ne consomment ni réseau ni quota.
3. **Quota : 100 requêtes par jour et par modèle.** Faites au plus **10 vrais appels par jour** (`USE_MODEL=true`) sur S00001 à S00010, et gardez 20 requêtes pour le jour de la démo.
4. **Point à valider (pas testé avec le vrai Groq)** : vérifier que `gpt-oss-120b` accepte `response_format: json_object`, `reasoning_effort: low` et `include_reasoning: false`. Si Groq renvoie 400, retirer le paramètre fautif dans `buildAgentRequest`.
5. Enregistrer chaque vraie sortie dans `fixtures/llm_outputs/<commande>_<cas>.json` et ajouter un test dans `agent.test.js`. **Si une bonne réponse est bloquée, corriger d'abord le prompt**, ensuite seulement le vérificateur (avec un test).
6. Mesurer les tokens réels (requête SQL dans `docs/TEST_LOG.md`) et les envoyer à Firas pour `docs/devpost/AI_DISCLOSURE.md`.
7. Tests à noter dans `docs/TEST_LOG.md` : T1, T2, T6 (quota épuisé), T12 (date inventée bloquée), T16 (`USE_MODEL=false`). Préparer T12 pour la vidéo.
8. Après chaque changement : `python3 n8n/build_workflows.py`, puis commiter aussi `n8n/workflows/`.

## Critères de fin
- tous les gabarits passent le vérificateur ;
- les sorties fautives sont bloquées ;
- le repli sur `gpt-oss-20b` fonctionne en cas de 429 ;
- au moins 5 vraies sorties Groq sont couvertes par des tests ;
- les tokens mesurés sont transmis.
