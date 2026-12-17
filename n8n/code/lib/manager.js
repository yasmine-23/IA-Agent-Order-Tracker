// Propriétaire : R5
// POINT DE CONTRÔLE HUMAIN : cas envoyés au gérant sur Telegram, et lecture de
// ses décisions. Seuls le chat_id ET l'expéditeur autorisés sont acceptés.
//
// Décisions possibles sur un cas E (client mécontent) ou V (réponse à valider) :
//   OUI / bouton « Envoyer le brouillon »  -> le brouillon est envoyé tel quel
//   texte libre en RÉPONSE au message du cas -> CE texte est envoyé, brouillon abandonné
//   NON / bouton « Refuser »               -> RIEN n'est envoyé, on demande sa réponse,
//                                            le cas reste ouvert
//   aucune réponse                          -> rien n'est envoyé (rappel au bout de 2 h)
// Cas H (transfert) : le gérant répond par un texte libre, ou clôt le cas.

const CASE_TITLES = {
  unhappy_after_answer: 'client mécontent de la réponse',
  unhappy_keyword: 'client mécontent',
  validation: 'réponse à valider avant envoi',
  refund: 'remboursement', return: 'retour', dispute: 'litige', damaged: 'article endommagé',
  missing_item: 'article manquant', cancel: 'annulation', quote: 'demande de devis',
  cancelled_order: 'commande annulée', maintenance: 'maintenance (triage)', injection: 'tentative de manipulation',
  doubt: 'demande non comprise', verification_failed: 'réponse IA bloquée par le vérificateur',
  model_doubt: 'le modèle a signalé un doute', llm_unavailable: 'modèle indisponible (quota ?)',
  odoo_unavailable: 'Odoo indisponible', lookup_locked: 'verrou après 3 échecs de recherche',
  rate_limit: 'limiteur anti-abus déclenché',
};
const CHANNEL_LABEL = { whatsapp: 'WhatsApp', telegram_client: 'Telegram (client)', n8n_chat: 'Chat de test' };

// Argument de agent.create_case
function buildCaseArg(ctx) {
  const c = ctx.case || {};
  return {
    case_type: c.case_type || 'H',
    reason: c.reason || 'doubt',
    status: c.status || 'open',
    channel: ctx.msg.channel,
    reply_to: ctx.msg.reply_to,
    user_key: ctx.msg.user_key,
    customer_first_name: (ctx.order && ctx.order.customer_first_name) || null,
    order_ref: ctx.order_ref || (c.triage && c.triage.order_ref) || (ctx.order && ctx.order.order_ref)
      || (ctx.db && ctx.db.state && ctx.db.state.last_order_ref) || null,
    customer_message: ctx.msg.text || `(${ctx.msg.msg_type})`,
    last_bot_reply: (ctx.db && ctx.db.state && ctx.db.state.last_bot_reply) || null,
    draft: (ctx.draft && ctx.draft.text) || c.draft || null,
    evidence: c.evidence ? { checks: c.evidence.checks, evidence: c.evidence.evidence } : null,
    triage: c.triage || null,
  };
}

function formatCaseMessage(caseId, arg, ctx) {
  const type = arg.case_type;
  const icon = type === 'E' ? '🟠' : type === 'V' ? '🟢' : arg.status === 'info' ? 'ℹ️' : '🔵';
  const L = [];
  L.push(`${icon} Cas #${caseId} — ${CASE_TITLES[arg.reason] || arg.reason}`);
  L.push(`Canal : ${CHANNEL_LABEL[arg.channel] || arg.channel}`);
  if (arg.customer_first_name) L.push(`Client : ${arg.customer_first_name}`);
  if (arg.order_ref) L.push(`Commande : ${arg.order_ref}`);
  if (arg.reason === 'rate_limit') {
    L.push(`Blocage automatique de ${(ctx.case && ctx.case.block_minutes) || '?'} min. Aucune action requise.`);
    return L.join('\n');
  }
  L.push('');
  L.push(`Message du client :\n« ${String(arg.customer_message || '').slice(0, 800)} »`);
  if (arg.last_bot_reply) L.push(`\nDernière réponse du bot :\n« ${String(arg.last_bot_reply).slice(0, 600)} »`);
  if (arg.triage) {
    const t = arg.triage;
    L.push(`\nTriage maintenance :\n- premier message : ${t.first_message || '—'}\n- description : ${t.description || '—'}\n- commande : ${t.order_ref || 'non fournie'}`);
  }
  if (arg.draft) {
    const label = type === 'V' ? 'RÉPONSE IA VÉRIFIÉE (à valider)' : type === 'H' ? 'RÉPONSE IA NON ENVOYÉE' : 'BROUILLON IA (à valider)';
    L.push(`\n✍️ ${label} :\n${String(arg.draft).slice(0, 1500)}`);
  }
  if (arg.evidence && arg.evidence.checks) {
    const c = arg.evidence.checks;
    L.push(`\nVérification par code : ${c.passed} sur ${c.total}${c.failed && c.failed.length ? ' — faits non vérifiés : ' + c.failed.map((f) => `${f.fact} (${f.reason})`).join(' ; ') : ' OK'}`);
    (arg.evidence.evidence || []).filter((e) => e.odoo_field !== 'règle').slice(0, 8)
      .forEach((e) => L.push(`• ${e.fact} ← ${e.odoo_field} = ${e.value}`));
  }
  if (ctx && ctx.draft && ctx.draft.warnings && ctx.draft.warnings.length) {
    L.push(`\n⚠️ Faits non vérifiables dans le brouillon : ${ctx.draft.warnings.join(' ; ')}`);
  }
  L.push('');
  if (type === 'E' || type === 'V') {
    L.push(arg.draft
      ? '👉 Boutons ci-dessous, ou RÉPONDEZ à ce message avec votre propre texte (il remplacera le brouillon).'
      : '👉 Pas de brouillon : RÉPONDEZ à ce message avec votre texte pour le client.');
  } else {
    L.push('👉 RÉPONDEZ à ce message avec votre réponse au client, ou bouton « Clore ».');
  }
  return L.join('\n').slice(0, 4000);
}

// ---------- Messages reçus du gérant ----------
function parseManagerUpdate(update, settings) {
  const res = { authorized: false, action: 'ignore', case_id: null, text: null, callback_query_id: null };
  let chatId; let fromId; let text = null; let replyTo = null; let data = null;
  if (update && update.callback_query) {
    const cq = update.callback_query;
    chatId = cq.message && cq.message.chat && cq.message.chat.id;
    fromId = cq.from && cq.from.id;
    data = cq.data || '';
    res.callback_query_id = cq.id;
  } else if (update && update.message) {
    const m = update.message;
    chatId = m.chat && m.chat.id;
    fromId = m.from && m.from.id;
    text = typeof m.text === 'string' ? m.text.trim() : null;
    replyTo = m.reply_to_message && m.reply_to_message.text;
  } else {
    return res;
  }
  res.chat_id = chatId;
  if (!settings.telegram_chat_id || !settings.telegram_manager_user_id) return res;
  if (String(chatId) !== settings.telegram_chat_id || String(fromId) !== settings.telegram_manager_user_id) {
    return res; // inconnu : ignoré, rien n'est lu ni envoyé
  }
  res.authorized = true;

  if (data) {
    const m = /^(OK|NO|EDIT|CLOSE):([EHV]\d+)$/.exec(data);
    if (!m) return Object.assign(res, { action: 'help' });
    const map = { OK: 'approve', NO: 'refuse', EDIT: 'edit_request', CLOSE: 'close' };
    return Object.assign(res, { action: map[m[1]], case_id: m[2] });
  }
  if (!text) return Object.assign(res, { action: 'help' });
  if (/^\/(start|aide|help)\b/i.test(text)) return Object.assign(res, { action: 'help' });

  const inText = /#?\b([EHV]\d+)\b/i.exec(text);
  const inReply = replyTo && /#([EHV]\d+)\b/.exec(replyTo);
  const caseId = inReply ? inReply[1] : (inText ? inText[1].toUpperCase() : null);
  if (!caseId) return Object.assign(res, { action: 'help' });
  res.case_id = caseId;

  const cleaned = inReply ? text : text.replace(/#?\b[EHV]\d+\b/i, '').trim();
  if (/^(oui|ok|yes|envoyer|valider|go)[\s!.]*$/i.test(cleaned)) return Object.assign(res, { action: 'approve' });
  if (/^(non|no|refuse|refus|refuser|cancel|annuler|stop)[\s!.]*$/i.test(cleaned)) return Object.assign(res, { action: 'refuse' });
  if (/^(clore|close|fermer|clos)[\s!.]*$/i.test(cleaned)) return Object.assign(res, { action: 'close' });
  if (!inReply) return Object.assign(res, { action: 'help' }); // un texte libre doit RÉPONDRE au message du cas
  if (cleaned.length < 2) return Object.assign(res, { action: 'help' });
  return Object.assign(res, { action: 'custom_text', text: cleaned.slice(0, 3000) });
}

const HELP = 'Commandes : répondez au message d\'un cas avec OUI, NON ou votre propre texte. Vous pouvez aussi écrire « OUI #E1 », « NON #E1 », « CLORE #H2 ».';

// caseRow : ligne agent.cases (ou null)
function decideManagerAction(parsed, caseRow) {
  const r = { send_text: null, update: null, feedback: null };
  if (parsed.action === 'help') return Object.assign(r, { feedback: HELP });
  if (!caseRow) return Object.assign(r, { feedback: `Cas ${parsed.case_id || ''} introuvable.` });
  const id = caseRow.case_id;
  if (['sent', 'closed', 'info'].includes(caseRow.status)) {
    return Object.assign(r, { feedback: `Le cas #${id} est déjà traité (${caseRow.status}). Rien n'a été envoyé.` });
  }
  switch (parsed.action) {
    case 'approve':
      if (!caseRow.draft || caseRow.case_type === 'H') {
        return Object.assign(r, { feedback: `Le cas #${id} n'a pas de brouillon à envoyer. Répondez au message du cas avec votre texte.` });
      }
      return Object.assign(r, {
        send_text: caseRow.draft,
        update: { case_id: id, status: 'sent', manager_reply: '[brouillon IA accepté]' },
        feedback: `✅ Brouillon envoyé au client (cas #${id}).`,
        decision: 'approved_draft',
      });
    case 'custom_text':
      return Object.assign(r, {
        send_text: parsed.text,
        update: { case_id: id, status: 'sent', manager_reply: parsed.text },
        feedback: `✅ Votre texte a été envoyé au client (cas #${id}). Le brouillon IA est abandonné.`,
        decision: 'manager_text',
      });
    case 'refuse':
      return Object.assign(r, {
        update: { case_id: id, status: 'awaiting_manager_text' },
        feedback: `❌ Rien n'a été envoyé au client. Le cas #${id} reste ouvert : RÉPONDEZ à ce message avec votre propre réponse.`,
        decision: 'refused',
      });
    case 'edit_request':
      return Object.assign(r, { feedback: `✏️ RÉPONDEZ à ce message avec le texte à envoyer pour le cas #${id}.`, decision: 'edit_requested' });
    case 'close':
      return Object.assign(r, {
        update: { case_id: id, status: 'closed' },
        feedback: `Cas #${id} clos. Aucun message n'a été envoyé au client.`,
        decision: 'closed',
      });
    default:
      return Object.assign(r, { feedback: HELP });
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildCaseArg, formatCaseMessage, parseManagerUpdate, decideManagerAction, CASE_TITLES, HELP };
}
