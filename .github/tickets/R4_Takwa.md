## [R4] Agent IA (Groq) et vérificateur par code (Takwa)

**Branche** : `feature/ai-agent` · **Relecture** : Sara · **Priorité** : 🟠 tests dès J0, vrais appels à partir du J2
**Guides** : `equipe/DEMARRAGE_Takwa.md`, `equipe/MISSION_Takwa.md`

### Objectif
Le modèle rédige à partir de la commande Odoo uniquement, et le vérificateur bloque tout fait non traçable.

### Tâches
- [ ] Paquet `4_Takwa_R4_ia` poussé sur `feature/ai-agent` (assemblage)
- [ ] Clé Groq gratuite créée, **Zero Data Retention** activée, Credential `Groq API (bearer)` créé
- [ ] `node --test tests/js/verifier.test.js tests/js/agent.test.js` verts
- [ ] Premier vrai appel (`USE_MODEL=true`) réussi ; paramètres Groq validés (`json_object`, `reasoning_effort`, `include_reasoning`)
- [ ] Au moins 5 vraies sorties Groq enregistrées dans `fixtures/llm_outputs/` et couvertes par des tests
- [ ] Prompt ajusté si de bonnes réponses sont bloquées (prompt d'abord, vérificateur ensuite)
- [ ] Repli sur `gpt-oss-20b` vérifié (T6)
- [ ] T1, T2, T6, T12 et T16 dans `docs/TEST_LOG.md`
- [ ] Tokens réels mesurés (`agent.exec_log`) et envoyés à Firas (AI Disclosure)
- [ ] Au plus 10 appels par jour ; 20 requêtes gardées pour la démo

### Critères de fin
Gabarits et vraies sorties vérifiés, sorties fautives bloquées, tokens mesurés, PR relue par Sara.
