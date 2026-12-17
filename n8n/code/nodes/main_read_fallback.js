// @owner R4
// @libs agent
const ctx = $('Lire réponse principale').first().json;
const parsed = parseGroqResponse($input.first().json);
const usage = Object.assign({}, ctx.usage);
usage.llm_calls += 1; usage.tokens_in += parsed.tokens_in; usage.tokens_out += parsed.tokens_out; usage.model = ctx.settings.llm_fallback;
return [{ json: Object.assign({}, ctx, { usage, parsed }) }];
