// @owner R2
// @libs hash, settings, messages, channels
const settings = loadSettings($env);
return normalizeTelegram($input.first().json, settings).map((msg) => ({ json: { msg } }));
