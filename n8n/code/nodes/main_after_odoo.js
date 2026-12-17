// @owner R1
// @libs settings, lookup
const ctx = $('Garde-fous').first().json;
const patch = afterLookup(ctx, $input.first().json);
const out = Object.assign({}, ctx, patch);
out.db_arg = sqlArg(patch.record_lookup || { user_key: ctx.msg.user_key, order_ref: ctx.order_ref, found: null });
return [{ json: out }];
