# Contrats entre les briques (figés au J0)

Toute modification d'un contrat = PR relue par les propriétaires des deux côtés.

| Contrat | Produit par | Consommé par | Fichier |
|---|---|---|---|
| `NormalizedMessage` | R2 (`lib/channels.js`) | R3, R4, R5 | `normalized_message.schema.json` |
| `OrderLookup` | R1 (méthode Odoo `bullman_order_lookup`) | R4 (agent + vérificateur), R5 | `order_lookup.schema.json` |
| `GuardDecision` | R3 (`lib/guard.js` → `decide`) | R1, R4, R5, R2 | `guard_decision.schema.json` |
| `AgentResult` | R4 (`lib/agent.js` → `finalizeAgentReply`) | R2, R5 | `agent_result.schema.json` |
| `CaseArg` | R5 (`lib/manager.js` → `buildCaseArg`) | base `agent.cases` (R3) | `case.schema.json` |

## Le contexte qui circule dans le workflow principal (`ctx`)

Un seul objet JSON traverse `wf_main_inbound`. Chaque nœud Code ajoute ses champs,
sans jamais supprimer ceux des autres (sauf les champs techniques `db_arg`, `llm_request`).

```
ctx = {
  msg:        NormalizedMessage,                 // R2
  settings:   Réglages (lib/settings.js),        // R2
  today:      "AAAA-MM-JJ" (Europe/Paris),
  execution_id, started_at, usage: {llm_calls, tokens_in, tokens_out, model},
  db:         {state, history[8], outbox[], locked_orders[]},   // R3 (agent.begin_turn)
  ...GuardDecision,                              // R3 : intent, order_ref, email, need_lookup,
                                                 //      need_draft, reply_key, case, next_state, outcome
  odoo:       {url, database, body},             // R1 (si need_lookup)
  order:      OrderLookup | null,                // R1
  need_agent: bool,                              // R1
  agent:      AgentResult,                       // R4
  client_reply: {text, ask_satisfaction} | null, // R4 (réponse vérifiée)
  draft:      {text, warnings[]} | null,         // R4 (brouillon gérant)
  case_id, case_arg, manager_text,               // R5
  send:       {text, main_text, ask_satisfaction} // R2
}
```

Règle : un texte rédigé par le modèle n'atteint `client_reply` QUE via `finalizeAgentReply`
(après le vérificateur). Les brouillons (`draft`) ne vont qu'au gérant.
