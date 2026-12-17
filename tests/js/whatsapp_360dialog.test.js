// Propriétaire : R2. Sandbox WhatsApp 360dialog (sans réseau).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const code = path.join(__dirname, '..', '..', 'n8n', 'code');
const read = (...p) => fs.readFileSync(path.join(code, ...p), 'utf8');
const libs = ['hash', 'settings', 'channels'].map((l) => read('lib', `${l}.js`)).join('\n');
const L = new Function('module', 'fixed', `${libs}\nreturn { loadSettings, buildWhatsAppRequest, parseWhatsAppSend, hmacSha256Hex };`)(undefined, (k) => `[${k}]`);
const S = L.loadSettings({ WHATSAPP_PROVIDER: '360dialog' });

const body = { entry: [{ changes: [{ field: 'messages', value: {
  contacts: [{ wa_id: '33600000000' }],
  messages: [{ from: '33600000000', id: 'wamid.1', timestamp: '1591955533', type: 'text', text: { body: 'Bonjour' } }],
} }] }] };
const AsyncFunction = (async () => {}).constructor;
function node(env, json, raw) {
  const fn = new AsyncFunction('module', 'fixed', '$env', '$input', `${libs}\n${read('nodes', 'main_norm_whatsapp.js')}`);
  const ctx = { helpers: { getBinaryDataBuffer: async () => raw } };
  return fn.call(ctx, undefined, (k) => k, env, { first: () => ({ json }) });
}
const ENV = { WHATSAPP_PROVIDER: '360dialog', WHATSAPP_VERIFY_TOKEN: 'secret-de-test' }; // scan:ok

test('360dialog : bon secret accepté', async () => {
  const out = await node(ENV, { body, query: { token: 'secret-de-test' } }); // scan:ok
  assert.equal(out.length, 1);
  assert.equal(out[0].json.msg.text, 'Bonjour');
  assert.equal(out[0].json.msg.reply_to, '33600000000');
});
test('360dialog : secret faux, absent ou non configuré rejeté', async () => {
  assert.deepEqual(await node(ENV, { body, query: { token: 'faux' } }), []);
  assert.deepEqual(await node(ENV, { body, query: {} }), []);
  assert.deepEqual(await node(ENV, { body }), []);
  assert.deepEqual(await node(ENV, { body, query: { token: ['secret-de-test'] } }), []);
  assert.deepEqual(await node({ WHATSAPP_PROVIDER: '360dialog' }, { body, query: { token: '' } }), []);
});
test('360dialog : accusés de réception ignorés', async () => {
  const st = { entry: [{ changes: [{ field: 'messages', value: { statuses: [{ status: 'sent' }] } }] }] };
  assert.deepEqual(await node(ENV, { body: st, query: { token: 'secret-de-test' } }), []); // scan:ok
});
test('360dialog : envoi en texte, jamais de boutons', () => {
  const r = L.buildWhatsAppRequest(S, '33600000000', 'Salut', true);
  assert.equal(r.url, 'https://waba-sandbox.360dialog.io/v1/messages');
  assert.equal(r.body.messaging_product, 'whatsapp');
  assert.equal(r.body.to, '33600000000');
  assert.equal(r.body.type, 'text');
  assert.match(r.body.text.body, /satisfaction_text_hint/);
  assert.equal(L.buildWhatsAppRequest(S, 'FR.abc', 'x', false).body.recipient, 'FR.abc');
});
test('360dialog : 201 = envoyé, 429 = quota dépassé', () => {
  assert.equal(L.parseWhatsAppSend({ statusCode: 201, body: '{"messages":[{"id":"w1"}]}' }).sent, true);
  assert.equal(L.parseWhatsAppSend({ statusCode: 429, body: '{}' }).sent, false);
});
test('Meta : comportement par défaut inchangé', async () => {
  const m = L.loadSettings({ WHATSAPP_PHONE_NUMBER_ID: '123' });
  const r = L.buildWhatsAppRequest(m, '336', 'Salut', true);
  assert.match(r.url, /graph\.facebook\.com\/v23\.0\/123\/messages/);
  assert.equal(r.body.type, 'interactive');
  const raw = Buffer.from(JSON.stringify(body));
  const env = { WHATSAPP_APP_SECRET: 'abc' };
  const sig = 'sha256=' + L.hmacSha256Hex('abc', new Uint8Array(raw));
  assert.equal((await node(env, { body, headers: { 'x-hub-signature-256': sig } }, raw)).length, 1);
  assert.deepEqual(await node(env, { body, headers: { 'x-hub-signature-256': 'sha256=00' }, query: { token: 'x' } }, raw), []);
});
