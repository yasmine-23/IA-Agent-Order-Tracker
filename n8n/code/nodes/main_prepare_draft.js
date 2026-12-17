// @owner R4
// @libs agent
// @prompts
const ctx = $input.first().json;
const s = ctx.settings;
return [{ json: Object.assign({}, ctx, { llm_url: GROQ_URL, llm_request: buildDraftRequest(ctx, s.llm_primary, s.llm_draft_temperature) }) }];
