// @owner R4
// @libs settings, messages, verifier, agent
const ctx = $('Préparer brouillon').first().json;
const parsed = parseGroqResponse($input.first().json);
const usage = Object.assign({}, ctx.usage);
usage.llm_calls += 1; usage.tokens_in += parsed.tokens_in; usage.tokens_out += parsed.tokens_out; usage.model = usage.model || ctx.settings.llm_primary;
const out = Object.assign({}, ctx, { usage, draft: parseDraft(parsed, ctx) });
delete out.llm_request;
return [{ json: out }];
