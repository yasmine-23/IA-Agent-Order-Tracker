// @owner R5
// @libs hash, settings, messages, channels, manager
// NŒUD DE DÉCISION DU GÉRANT : c'est le SEUL chemin qui mène à un envoi de brouillon.
const base = $('Filtrer & interpréter').first().json;
const caseRow = ($input.first().json.result || {}).case || null;
const d = decideManagerAction(base.parsed, caseRow);
const out = Object.assign({}, base, { decision: d, case_row: caseRow, deliver: null });
if (d.send_text && caseRow) {
  const channel = caseRow.channel;
  out.deliver = { channel, reply_to: caseRow.reply_to, text: d.send_text };
  if (channel === 'whatsapp') {
    out.deliver.wa_request = buildWhatsAppRequest(base.settings, caseRow.reply_to, d.send_text, false);
  }
  if (channel === 'n8n_chat') {
    // le chat de test ne peut pas recevoir de message spontané : remis au prochain message du client
    d.update.outbox_text = `${fixed('manager_prefix')}\n${d.send_text}`;
    d.feedback += ' (chat de test : le message s\'affichera au prochain message du client)';
  }
}
return [{ json: out }];
