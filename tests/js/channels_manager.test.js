// Propriétaires : R2 (canaux) et R5 (gérant) — lancer : node --test tests/js
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

Object.assign(global, require('../../n8n/code/lib/hash.js'), require('../../n8n/code/lib/messages.js'));
const H = require('../../n8n/code/lib/hash.js');
const C = require('../../n8n/code/lib/channels.js');
const M = require('../../n8n/code/lib/manager.js');
const { loadSettings } = require('../../n8n/code/lib/settings.js');

const settings = loadSettings({ USER_KEY_SALT: 's', TELEGRAM_MANAGER_CHAT_ID: '111', TELEGRAM_MANAGER_USER_ID: '111', WHATSAPP_PHONE_NUMBER_ID: '999', DEMO_MODE: 'true' });

test('SHA-256 et HMAC en JS pur = module crypto de Node', () => {
  for (const s of ['', 'abc', 'é€😀', 'x'.repeat(1000)]) {
    assert.equal(H.sha256Hex(s), crypto.createHash('sha256').update(s).digest('hex'));
  }
  const body = Buffer.from('{"entry":[]}');
  assert.equal(H.hmacSha256Hex('secret', new Uint8Array(body)), crypto.createHmac('sha256', 'secret').update(body).digest('hex'));
});

test('signature WhatsApp : bonne acceptée, mauvaise refusée', () => {
  const body = new Uint8Array(Buffer.from('{"object":"whatsapp_business_account"}'));
  const sig = 'sha256=' + crypto.createHmac('sha256', 'appsecret').update(body).digest('hex');
  assert.equal(C.verifyWhatsAppSignature(body, sig, 'appsecret'), true);
  assert.equal(C.verifyWhatsAppSignature(body, sig, 'autre'), false);
  assert.equal(C.verifyWhatsAppSignature(body, null, 'appsecret'), false);
});

test('normalisation WhatsApp : texte, bouton, vocal, statut ignoré', () => {
  const wa = (m) => ({ entry: [{ changes: [{ field: 'messages', value: { contacts: [{ wa_id: '33600000001' }], messages: [m] } }] }] });
  const t = C.normalizeWhatsApp(wa({ from: '33600000001', id: 'wamid.1', timestamp: '1765900000', type: 'text', text: { body: 'Où est S00001 ?' } }), settings)[0];
  assert.equal(t.msg_type, 'text');
  assert.equal(t.reply_to, '33600000001');
  assert.notEqual(t.user_key, '33600000001', 'identifiant pseudonymisé');
  const b = C.normalizeWhatsApp(wa({ from: '33600000001', id: 'wamid.2', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'SAT_NO', title: 'Non' } } }), settings)[0];
  assert.equal(b.button_payload, 'SAT_NO');
  assert.equal(C.normalizeWhatsApp(wa({ from: '1', id: 'w3', type: 'audio', audio: {} }), settings)[0].msg_type, 'audio');
  assert.deepEqual(C.normalizeWhatsApp({ entry: [{ changes: [{ field: 'messages', value: { statuses: [{}] } }] }] }, settings), []);
});

test('normalisation Telegram et chat', () => {
  const t = C.normalizeTelegram({ update_id: 5, message: { chat: { id: 42, type: 'private' }, from: { id: 42 }, text: '/start' } }, settings)[0];
  assert.equal(t.text, 'Bonjour');
  assert.equal(C.normalizeTelegram({ update_id: 6, message: { chat: { id: 42, type: 'private' }, voice: {} } }, settings)[0].msg_type, 'audio');
  assert.deepEqual(C.normalizeTelegram({ update_id: 7, message: { chat: { id: -5, type: 'group' }, text: 'x' } }, settings), []);
  const cb = C.normalizeTelegram({ update_id: 8, callback_query: { id: 'q', data: 'SAT_YES', message: { chat: { id: 42 } } } }, settings)[0];
  assert.equal(cb.button_payload, 'SAT_YES');
  const ch = C.normalizeChat({ sessionId: 'abc', action: 'sendMessage', chatInput: 'Bonjour' }, settings)[0];
  assert.equal(ch.channel, 'n8n_chat');
  assert.deepEqual(C.normalizeChat({ sessionId: 'abc', action: 'loadPreviousSession' }, settings), []);
});

test('composition : présentation IA au 1er message, preuve en mode démo', () => {
  const ctx = {
    msg: { channel: 'n8n_chat' },
    db: { state: { ai_disclosed: false }, outbox: [] },
    client_reply: { text: 'Votre commande S00001 est confirmée.', ask_satisfaction: true },
    agent: { checks_label: '4 sur 4 OK', evidence: [{ fact: 'commande S00001', odoo_field: 'order_ref -> sale.order.name', value: 'S00001' }] },
  };
  const out = C.composeClientText(ctx, settings);
  assert.match(out.text, /assistant IA/);
  assert.match(out.text, /Répondez Oui ou Non/);
  assert.match(out.text, /4 sur 4 OK/);
  ctx.db.state.ai_disclosed = true;
  ctx.msg.channel = 'whatsapp';
  const wa = C.composeClientText(ctx, settings);
  assert.doesNotMatch(wa.text, /assistant IA|Preuve/);
  assert.equal(wa.ask_satisfaction, true);
});

test('envoi WhatsApp : boutons Oui/Non interactifs', () => {
  const r = C.buildWhatsAppRequest(settings, '33600000001', 'Réponse', true);
  assert.equal(r.body.type, 'interactive');
  assert.deepEqual(r.body.interactive.action.buttons.map((b) => b.reply.id), ['SAT_YES', 'SAT_NO']);
  assert.match(r.url, /\/999\/messages$/);
  assert.equal(C.parseWhatsAppSend({ statusCode: 400, body: '{"error":{"code":131030,"message":"Recipient not in allowed list"}}' }).sent, false);
});

// ---------- Gérant (R5) ----------
const upd = (patch) => ({ message: Object.assign({ chat: { id: 111 }, from: { id: 111 } }, patch) });

test('gérant : un inconnu est ignoré, même avec le bon chat_id', () => {
  assert.equal(M.parseManagerUpdate({ message: { chat: { id: 222 }, from: { id: 222 }, text: 'OUI #E1' } }, settings).authorized, false);
  assert.equal(M.parseManagerUpdate({ message: { chat: { id: 111 }, from: { id: 333 }, text: 'OUI #E1' } }, settings).authorized, false);
});

test('gérant : OUI, NON, texte libre en réponse, boutons', () => {
  const reply = { text: '🟠 Cas #E1 — client mécontent' };
  assert.equal(M.parseManagerUpdate(upd({ text: 'OUI', reply_to_message: reply }), settings).action, 'approve');
  assert.equal(M.parseManagerUpdate(upd({ text: 'non', reply_to_message: reply }), settings).action, 'refuse');
  const ct = M.parseManagerUpdate(upd({ text: 'Bonjour, je vous rappelle demain.', reply_to_message: reply }), settings);
  assert.deepEqual([ct.action, ct.case_id], ['custom_text', 'E1']);
  assert.equal(M.parseManagerUpdate(upd({ text: 'NON #E1' }), settings).action, 'refuse');
  assert.equal(M.parseManagerUpdate(upd({ text: 'Un texte sans répondre au cas' }), settings).action, 'help');
  const cb = M.parseManagerUpdate({ callback_query: { id: 'q', data: 'OK:E1', from: { id: 111 }, message: { chat: { id: 111 } } } }, settings);
  assert.deepEqual([cb.action, cb.case_id], ['approve', 'E1']);
});

test('gérant : décisions et effets', () => {
  const caseRow = { case_id: 'E1', case_type: 'E', status: 'open', draft: 'Toutes nos excuses.' };
  const ok = M.decideManagerAction({ action: 'approve', case_id: 'E1' }, caseRow);
  assert.equal(ok.send_text, 'Toutes nos excuses.');
  const no = M.decideManagerAction({ action: 'refuse', case_id: 'E1' }, caseRow);
  assert.equal(no.send_text, null, 'refus : RIEN n\'est envoyé');
  assert.equal(no.update.status, 'awaiting_manager_text');
  assert.match(no.feedback, /#E1/, 'le gérant peut répondre à ce message');
  const txt = M.decideManagerAction({ action: 'custom_text', case_id: 'E1', text: 'Mon texte' }, Object.assign({}, caseRow, { status: 'awaiting_manager_text' }));
  assert.equal(txt.send_text, 'Mon texte');
  const done = M.decideManagerAction({ action: 'approve', case_id: 'E1' }, Object.assign({}, caseRow, { status: 'sent' }));
  assert.equal(done.send_text, null, 'pas de double envoi');
  const h = M.decideManagerAction({ action: 'approve', case_id: 'H1' }, { case_id: 'H1', case_type: 'H', status: 'open', draft: 'x' });
  assert.equal(h.send_text, null, 'cas H : pas de brouillon IA envoyable');
});

test('message de cas : brouillon étiqueté, preuves, consignes', () => {
  const ctx = { msg: { channel: 'whatsapp', reply_to: '336', user_key: 'k', text: 'Toujours rien !', msg_type: 'text' }, case: { case_type: 'E', reason: 'unhappy_after_answer' }, draft: { text: 'Toutes nos excuses.', warnings: [] }, db: { state: { last_bot_reply: 'Votre colis…' } } };
  const arg = M.buildCaseArg(ctx);
  const text = M.formatCaseMessage('E1', arg, ctx);
  assert.match(text, /Cas #E1/);
  assert.match(text, /BROUILLON IA/);
  assert.match(text, /RÉPONDEZ/);
});
