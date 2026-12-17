// @owner R4
// @libs settings, messages, verifier, templates, agent
// @prompts
const ctx = $('Préparer agent').first().json;
const parsed = parseGroqResponse($input.first().json);
const usage = Object.assign({}, ctx.usage);
usage.llm_calls += 1; usage.tokens_in += parsed.tokens_in; usage.tokens_out += parsed.tokens_out; usage.model = ctx.settings.llm_primary;
if (!parsed.ok && parsed.retryable && ctx.settings.llm_fallback) {
  return [{ json: Object.assign({}, ctx, { usage, need_fallback: true, primary_error: parsed.error, llm_request: buildAgentRequest(ctx, ctx.settings.llm_fallback) }) }];
}
return [{ json: Object.assign({}, ctx, { usage, need_fallback: false, parsed }) }];
