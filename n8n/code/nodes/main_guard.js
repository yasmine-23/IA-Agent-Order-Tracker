// @owner R3
// @libs settings, guard, lookup
const base = $('Réglages & contexte').first().json.ctx;
const db = $input.first().json.result || {};
const d = decide(base.msg, db, base.settings);
if (d.route === 'ignore') {
  // le chat de test attend toujours une réponse : on lui signale le blocage
  if (base.msg.channel === 'n8n_chat' && d.outcome === 'rate_limited_silent') {
    d.route = 'continue';
    d.reply_key = 'rate_limited';
  } else {
    return [];
  }
}
const ctx = Object.assign({}, base, d, {
  db: { state: db.state || {}, history: db.history || [], outbox: db.outbox || [], locked_orders: db.locked_orders || [] },
});
if (ctx.need_lookup) ctx.odoo = buildOdooRequest(ctx, ctx.settings);
return [{ json: ctx }];
