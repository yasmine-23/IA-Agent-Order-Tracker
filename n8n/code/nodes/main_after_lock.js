// @owner R1
// @libs lookup
const ctx = $('Après Odoo').first().json;
const r = $input.first().json.result || {};
const patch = afterLockCheck(ctx, r);
const out = Object.assign({}, ctx, patch);
if (r.new_lock) out.need_agent = false;
delete out.db_arg;
return [{ json: out }];
