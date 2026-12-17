// @owner R2
// @libs hash
// Vérification du webhook par Meta (GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...)
const q = $input.first().json.query || {};
const ok = q['hub.mode'] === 'subscribe' && safeEqual(q['hub.verify_token'], $env.WHATSAPP_VERIFY_TOKEN || '') && !!$env.WHATSAPP_VERIFY_TOKEN;
return [{ json: { ok, challenge: ok ? String(q['hub.challenge'] || '') : '' } }];
