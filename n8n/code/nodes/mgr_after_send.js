// @owner R5
// @libs hash, settings, messages, channels
const ctx = $('Décider').first().json;
const d = ctx.decision;
let feedback = d.feedback;
let update = d.update ? Object.assign({}, d.update) : null;
if (ctx.deliver && ctx.deliver.channel === 'whatsapp' && $('WhatsApp — envoyer (gérant)').isExecuted) {
  const r = parseWhatsAppSend($('WhatsApp — envoyer (gérant)').first().json);
  if (!r.sent) {
    feedback = `⚠️ Échec de l'envoi WhatsApp (${r.error}). Le cas reste ouvert. Si plus de 24 h se sont écoulées depuis le dernier message du client, WhatsApp refuse les messages libres.`;
    update = update ? Object.assign(update, { status: 'awaiting_manager_text' }) : null;
  }
}
const arg = Object.assign({ case_id: (ctx.parsed && ctx.parsed.case_id) || 'NONE' }, update || {}, {
  log: { execution_id: ctx.execution_id, channel: ctx.case_row ? ctx.case_row.channel : null, intent: 'manager_decision', outcome: d.decision || ctx.parsed.action },
});
return [{ json: Object.assign({}, ctx, { feedback, db_arg: sqlArg(arg) }) }];
