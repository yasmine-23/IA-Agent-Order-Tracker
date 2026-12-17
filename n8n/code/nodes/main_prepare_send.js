// @owner R2
// @libs hash, settings, messages, channels
const ctx = $input.first().json;
const composed = composeClientText(ctx, ctx.settings);
const out = Object.assign({}, ctx, { send: composed });
if (composed && ctx.msg.channel === 'whatsapp') {
  out.wa_request = buildWhatsAppRequest(ctx.settings, ctx.msg.reply_to, composed.text, composed.ask_satisfaction);
}
return [{ json: out }];
