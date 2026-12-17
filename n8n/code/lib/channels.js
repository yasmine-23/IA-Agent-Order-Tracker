// Propriétaire : R2
// Entrée : 3 canaux -> un seul format NormalizedMessage (voir contracts/).
// Sortie : composition du texte final et construction des requêtes d'envoi.
// Le modèle n'envoie jamais rien : seul ce code construit les envois.

/* global userKey, hmacSha256Hex, safeEqual, fixed */

const WA_TYPES = {
  text: 'text', interactive: 'button', button: 'button',
  audio: 'audio', voice: 'audio', image: 'image', video: 'image', sticker: 'sticker',
  document: 'other', location: 'other', contacts: 'other', reaction: 'other', unsupported: 'other',
};

function baseMessage(channel, rawId, replyTo, settings) {
  return {
    channel,
    user_key: userKey(channel, rawId, settings.user_key_salt),
    reply_to: String(replyTo),
    allowlisted: settings.security_allowlist.includes(String(rawId)),
    text: null,
    msg_type: 'other',
    button_payload: null,
    msg_id: null,
    ts: new Date().toISOString(),
  };
}

// ---------- WhatsApp Cloud API ----------
function verifyWhatsAppSignature(rawBytes, header, appSecret) {
  if (!appSecret || !header || !rawBytes) return false;
  const expected = 'sha256=' + hmacSha256Hex(appSecret, rawBytes);
  return safeEqual(expected, String(header).trim().toLowerCase());
}

// Sandbox 360dialog : pas de signature documentée. On exige donc un secret dans
// l'adresse du webhook (?token=...), comparé à WHATSAPP_VERIFY_TOKEN.
function verifyWebhookToken(query, secret) {
  const token = query && query.token;
  if (!secret || typeof token !== 'string' || !token) return false;
  return safeEqual(token, String(secret));
}

function normalizeWhatsApp(body, settings) {
  const out = [];
  for (const entry of (body && body.entry) || []) {
    for (const change of entry.changes || []) {
      if (change.field !== 'messages') continue;
      const value = change.value || {};
      const contact = (value.contacts || [])[0] || {};
      for (const m of value.messages || []) {
        const rawId = m.from || m.from_user_id || contact.wa_id || contact.user_id;
        if (!rawId) continue;
        const msg = baseMessage('whatsapp', rawId, m.from || rawId, settings);
        msg.msg_id = `wa:${m.id}`;
        if (m.timestamp) msg.ts = new Date(Number(m.timestamp) * 1000).toISOString();
        msg.msg_type = WA_TYPES[m.type] || 'other';
        if (m.type === 'text') msg.text = m.text && m.text.body;
        if (m.type === 'interactive') {
          const r = (m.interactive && (m.interactive.button_reply || m.interactive.list_reply)) || {};
          msg.button_payload = r.id || null;
          msg.text = r.title || null;
        }
        if (m.type === 'button') {
          msg.button_payload = (m.button && m.button.payload) || null;
          msg.text = (m.button && m.button.text) || null;
        }
        out.push(msg);
      }
    }
  }
  // un message par exécution : les autres (rares) sont repris par Meta dans leurs propres webhooks
  return out.slice(0, 1);
}

// ---------- Telegram (bot « client », canal de secours pour le jury) ----------
function normalizeTelegram(update, settings) {
  if (update && update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message && cq.message.chat && cq.message.chat.id;
    const msg = baseMessage('telegram_client', chatId, chatId, settings);
    msg.msg_id = `tg:${update.update_id}`;
    msg.msg_type = 'button';
    msg.button_payload = ['SAT_YES', 'SAT_NO'].includes(cq.data) ? cq.data : null;
    msg.text = cq.data === 'SAT_YES' ? 'Oui' : cq.data === 'SAT_NO' ? 'Non' : null;
    msg.callback_query_id = cq.id;
    return [msg];
  }
  const m = update && update.message;
  if (!m || !m.chat) return [];
  if (m.chat.type && m.chat.type !== 'private') return []; // jamais dans un groupe
  const msg = baseMessage('telegram_client', m.chat.id, m.chat.id, settings);
  msg.msg_id = `tg:${update.update_id}`;
  if (m.date) msg.ts = new Date(m.date * 1000).toISOString();
  if (typeof m.text === 'string') {
    msg.msg_type = 'text';
    msg.text = m.text.replace(/^\/start\b/, 'Bonjour').trim() || 'Bonjour';
  } else if (m.voice || m.audio || m.video_note) msg.msg_type = 'audio';
  else if (m.photo || m.video) msg.msg_type = 'image';
  else if (m.sticker) msg.msg_type = 'sticker';
  return [msg];
}

// ---------- Chat de test n8n (jury) ----------
function normalizeChat(json, settings, nowMs) {
  if (!json || (json.action && json.action !== 'sendMessage')) return [];
  const session = String(json.sessionId || 'anonymous');
  const msg = baseMessage('n8n_chat', session, session, settings);
  msg.msg_type = 'text';
  msg.text = String(json.chatInput || '');
  msg.msg_id = `chat:${session}:${nowMs || Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
  return [msg];
}

// ---------- Composition du message final ----------
function composeClientText(ctx, settings) {
  const parts = [];
  const state = (ctx.db && ctx.db.state) || {};
  (ctx.db && ctx.db.outbox ? ctx.db.outbox : []).forEach((t) => parts.push(t));
  const main = ctx.client_reply && ctx.client_reply.text
    ? ctx.client_reply.text
    : (ctx.reply_key ? fixed(ctx.reply_key) : null);
  if (!main && !parts.length) return null;
  if (main && !state.ai_disclosed) parts.push(fixed('ai_intro'));
  if (main) parts.push(main);
  const askSatisfaction = !!(ctx.client_reply && ctx.client_reply.ask_satisfaction);
  if (askSatisfaction && ctx.msg.channel === 'n8n_chat') parts.push(fixed('satisfaction_text_hint'));
  if (settings.demo_mode && ctx.msg.channel === 'n8n_chat' && ctx.agent && ctx.agent.checks_label) {
    const ev = (ctx.agent.evidence || []).filter((e) => e.odoo_field !== 'règle')
      .map((e) => `• ${e.fact} ← ${e.odoo_field} = ${e.value}`);
    parts.push(['— Preuve (mode démo) — vérification par code : ' + ctx.agent.checks_label].concat(ev).join('\n'));
  }
  return {
    text: parts.join('\n\n'),
    main_text: main,
    ask_satisfaction: askSatisfaction && ctx.msg.channel !== 'n8n_chat',
  };
}

function buildWhatsAppRequest(settings, to, text, withButtons) {
  if (settings.whatsapp_provider === '360dialog') {
    // Sandbox : texte libre seulement (boutons non garantis), 25 envois au maximum
    const content = withButtons ? `${text}\n\n${fixed('satisfaction_text_hint')}` : text;
    const dest = /^\+?\d+$/.test(String(to)) ? { to: String(to) } : { recipient: String(to) };
    return {
      url: 'https://waba-sandbox.360dialog.io/v1/messages',
      body: Object.assign({ messaging_product: 'whatsapp', recipient_type: 'individual' }, dest,
        { type: 'text', text: { body: content.slice(0, 4096) } }),
    };
  }
  const url = `https://graph.facebook.com/${settings.whatsapp_graph_version}/${settings.whatsapp_phone_number_id}/messages`;
  if (withButtons && text.length <= 1024) {
    return {
      url,
      body: {
        messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'interactive',
        interactive: {
          type: 'button',
          body: { text },
          action: { buttons: [
            { type: 'reply', reply: { id: 'SAT_YES', title: 'Oui' } },
            { type: 'reply', reply: { id: 'SAT_NO', title: 'Non' } },
          ] },
        },
      },
    };
  }
  const body = withButtons ? `${text}\n\n${fixed('satisfaction_text_hint')}` : text;
  return {
    url,
    body: { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: body.slice(0, 4096) } },
  };
}

function parseWhatsAppSend(http) {
  const status = http && (http.statusCode || http.status);
  let body = http && (http.body !== undefined ? http.body : http.data);
  try { if (typeof body === 'string') body = JSON.parse(body); } catch (e) { body = {}; }
  // Meta répond 200, le Sandbox 360dialog répond 201
  if ((status === 200 || status === 201) && body && body.messages && body.messages[0]) {
    return { sent: true, provider_msg_id: body.messages[0].id };
  }
  const err = (body && body.error) || {};
  // 131030 : destinataire hors liste autorisée ; 131047 : fenêtre de 24 h dépassée ; 190 : jeton expiré
  return { sent: false, error: `${status || 'network'}:${err.code || ''}:${err.message || ''}`.slice(0, 200) };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeWhatsApp, normalizeTelegram, normalizeChat, verifyWhatsAppSignature, verifyWebhookToken,
    composeClientText, buildWhatsAppRequest, parseWhatsAppSend,
  };
}
