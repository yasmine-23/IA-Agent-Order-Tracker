// @owner R5
const ctx = $('Après envoi').first().json;
return [{ json: { chat_id: ctx.settings.telegram_chat_id, text: ctx.feedback } }];
