// @owner R4
// @libs settings, messages, verifier, templates, agent
// @prompts
// GARDE-FOU CENTRAL : rien de rédigé par le modèle ne sort sans passer ici
const ctx = $input.first().json;
const patch = finalizeAgentReply(ctx, ctx.parsed, ctx.settings, false);
const out = Object.assign({}, ctx, patch);
delete out.llm_request; delete out.parsed;
return [{ json: out }];
