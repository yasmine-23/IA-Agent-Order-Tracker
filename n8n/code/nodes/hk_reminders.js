// @owner R5
// @libs settings, manager
const settings = loadSettings($env);
const due = ($input.first().json.result || {}).due || [];
if (!settings.telegram_chat_id) return [];
return due.map((c) => ({
  json: {
    chat_id: settings.telegram_chat_id,
    text: `⏰ Rappel : le cas #${c.case_id} (${CASE_TITLES[c.reason] || c.reason}${c.order_ref ? ', commande ' + c.order_ref : ''}) attend votre décision depuis plus de 2 h. Rien n'a été envoyé au client. Répondez au message du cas, ou écrivez « OUI #${c.case_id} », « NON #${c.case_id} », « CLORE #${c.case_id} ».`,
  },
}));
