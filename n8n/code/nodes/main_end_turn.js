// @owner R3
// @libs settings, channels, messages, hash
const ctx = $('Préparer envoi').isExecuted ? $('Préparer envoi').first().json : $input.first().json;
let sendStatus = ctx.send ? 'sent' : 'no_reply';
if (ctx.msg.channel === 'whatsapp' && $('WhatsApp — envoyer').isExecuted) {
  const r = parseWhatsAppSend($('WhatsApp — envoyer').first().json);
  sendStatus = r.sent ? 'sent' : `send_failed ${r.error}`;
}
const mainText = ctx.send ? ctx.send.main_text : null;
const state = Object.assign({}, ctx.next_state, {
  ai_disclosed: !!(ctx.next_state && ctx.next_state.ai_disclosed) || !!mainText,
  // « dernière réponse du bot » = la dernière réponse sur la commande (pas les messages fixes)
  last_bot_reply: ctx.client_reply && ctx.client_reply.text ? mainText : null,
});
const a = ctx.agent || {};
const arg = {
  user_key: ctx.msg.user_key,
  user_text: ctx.msg.text || `(${ctx.msg.msg_type})`,
  bot_text: mainText,
  state,
  log: {
    execution_id: ctx.execution_id,
    workflow: 'main',
    channel: ctx.msg.channel,
    intent: ctx.intent,
    outcome: `${ctx.outcome || 'unknown'}${sendStatus === 'sent' ? '' : ' | ' + sendStatus}`.slice(0, 200),
    checks_passed: a.checks ? a.checks.passed : null,
    checks_total: a.checks ? a.checks.total : null,
    evidence_fields: (a.evidence || []).map((e) => e.odoo_field).filter((f) => f !== 'règle'),
    model: ctx.usage && ctx.usage.model,
    llm_calls: ctx.usage ? ctx.usage.llm_calls : 0,
    tokens_in: ctx.usage ? ctx.usage.tokens_in : 0,
    tokens_out: ctx.usage ? ctx.usage.tokens_out : 0,
    duration_ms: Date.now() - ctx.started_at,
  },
};
return [{ json: { ctx, db_arg: sqlArg(arg) } }];
