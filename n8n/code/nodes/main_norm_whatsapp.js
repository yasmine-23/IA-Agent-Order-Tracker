// @owner R2
// @libs hash, settings, messages, channels
const settings = loadSettings($env);
const item = $input.first();
const body = item.json.body || {};
if (settings.whatsapp_provider === '360dialog') {
  // secret absent ou faux dans l'adresse : requête rejetée sans traitement
  if (!verifyWebhookToken(item.json.query, $env.WHATSAPP_VERIFY_TOKEN || '')) return [];
} else if (settings.whatsapp_verify_signature) {
  const headers = item.json.headers || {};
  let raw = null;
  try {
    raw = new Uint8Array(await this.helpers.getBinaryDataBuffer(0, 'data'));
  } catch (e) {
    const b64 = item.binary && item.binary.data && item.binary.data.data;
    if (b64) raw = new Uint8Array(Buffer.from(b64, 'base64'));
  }
  if (!raw || !verifyWhatsAppSignature(raw, headers['x-hub-signature-256'], $env.WHATSAPP_APP_SECRET || '')) {
    // signature absente ou fausse : requête rejetée sans traitement
    return [];
  }
}
return normalizeWhatsApp(body, settings).map((msg) => ({ json: { msg } }));
