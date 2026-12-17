// @owner R4
// @libs settings, messages, verifier, templates, agent
// @prompts
const ctx = $input.first().json;
const s = ctx.settings;
if (!s.use_model) {
  // mode dégradé : gabarits + vérificateur, aucun appel au modèle
  const patch = finalizeAgentReply(ctx, null, s, true);
  return [{ json: Object.assign({}, ctx, patch, { call_llm: false }) }];
}
return [{ json: Object.assign({}, ctx, { call_llm: true, llm_request: buildAgentRequest(ctx, s.llm_primary), llm_url: GROQ_URL }) }];
