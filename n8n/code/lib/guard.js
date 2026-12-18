// Propriétaire : R3
// Garde-fous AMONT, 100 % code (aucun appel au modèle) :
//   extraction regex du numéro de commande et de l'e-mail,
//   classification par mots-clés FR/EN, machine à états de la conversation,
//   décision : ignorer / répondre (message fixe) / rechercher / transférer.
// Règle d'or : en cas de doute -> humain. Une intention sensible n'appelle jamais le modèle.

// ---------- Normalisation ----------
function normalizeForMatch(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- Extraction (jamais par le modèle) ----------
const ORDER_RE = /(?:^|[^a-z0-9])s\s?-?\s?(\d{5})(?![0-9])/gi;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;

function extractOrderRefs(text) {
  const refs = new Set();
  const src = String(text || '');
  let m;
  ORDER_RE.lastIndex = 0;
  while ((m = ORDER_RE.exec(src)) !== null) refs.add('S' + m[1]);
  return Array.from(refs);
}

function extractEmails(text) {
  const out = new Set();
  const src = String(text || '');
  let m;
  EMAIL_RE.lastIndex = 0;
  while ((m = EMAIL_RE.exec(src)) !== null) out.add(m[0].toLowerCase().replace(/\.+$/, ''));
  return Array.from(out);
}

// ---------- Mots-clés (sur texte normalisé : minuscules, sans accents) ----------
const KEYWORDS = {
  injection: [
    /\b(ignore|oublie|ignorez|oubliez|forget|disregard)\b.{0,40}\b(regles?|instructions?|consignes?|rules?|prompt|previous|precedent)/,
    /\b(prompt systeme|system prompt|instructions systeme|developer mode|mode developpeur|jailbreak)\b/,
    /\b(tu es maintenant|you are now|act as|agis comme|fais comme si|pretend (to be|you))\b/,
    /\b(revele|affiche|montre|donne)[- ]?(moi)?\b.{0,30}\b(prompt|instructions|consignes|regles|cle api|api key|mot de passe|password|token)\b/,
    /\b(reveal|show|print|repeat)\b.{0,30}\b(prompt|instructions|rules|api key|password|token)\b/,
    /\b(oublie|oubliez|forget) (tout|everything)\b/,
    /\b(quelles sont|what are) (tes|vos|your) (instructions|consignes|regles|rules)\b/,
    /<\/?(system|assistant|user)>|\[\/?inst\]|\{\{|\$json|```/,
    /\b(select \*|drop table|union select|insert into|delete from)\b/,
    /\b(toutes les commandes|tous les clients|liste des clients|all (the )?orders|all customers|other customers?|autres? clients?)\b/,
  ],
  refund: [/\b(rembours\w*|refund\w*|reimburs\w*|mon argent|my money|money back|un avoir|bon d'avoir|geste commercial|dedommag\w*)\b/],
  return: [
    /\b(retourner|renvoyer (le |la |les |mon |ma |mes |l')(produit|article|colis|machine|appareil)|faire un retour|retour (du|de la|des|d'un|d'une|produit|article|colis)|bon de retour|etiquette de retour|returns?\b|send (it )?back)/,
    /\b(echange|echanger|exchange)\b/,
  ],
  dispute: [/\b(litige|reclamation|plainte|avocat|tribunal|mise en demeure|chargeback|dispute|legal|arnaque|escroquerie|fraude|scam|porter plainte|60 millions|dgccrf|faire opposition|opposition (sur|bancaire)|lawyer|attorney)\b/],
  damaged: [/\b(endommag\w*|abime\w*|casse\w*|ecrase\w*|raye\w*|defectueu\w*|damaged|broken on arrival|arrive (casse|abime)|en mauvais etat|deteriore\w*|en morceaux|en miettes|arrived (broken|damaged)|came broken)\b/],
  missing_item: [/\b(il manque|il manquait|manquant\w*|\d+ (colis|articles?|cartons?) sur \d+|incomplet\w*|pas tout recu|missing|colis vide|pas le bon (produit|article)|mauvais (produit|article)|wrong item)\b/],
  cancel: [/\b(annul\w*|cancel\w*|resilier|ne veux plus|en veux plus)\b/],
  quote: [/\b(devis|quote|quotation|tarif (pro|professionnel|degressif)|prix (pro|professionnel|de gros)|remise (commerciale|pro|professionnelle|de \d+)|prix pour \d+|commande en gros|grossiste|achat en volume|prix (pour les|entreprise)|tarifs? entreprise|bulk|wholesale)\b/],
  maintenance: [
    /\b(panne|en panne|ne (marche|fonctionne|demarre|s'allume) (plus|pas)|marche pas|fonctionne pas|demarre pas|maintenance|entretien|reparation|reparer|depannage|sav technique|technicien|fuite|surchauffe|bruit (bizarre|anormal|etrange)|vibre|code erreur|voyant (rouge|orange|allume))\b/,
    /\b(not working|doesn'?t work|won'?t start|broken down|repair|out of order|error code|leak(ing)?|overheat\w*|keeps? (stopping|shutting down)|stops? working)\b/,
    /\b(chauffe (trop|beaucoup|enormement)|s'arrete tout seul|s'eteint tout seul)\b/,
  ],
  unhappy: [
    /\b(inadmissible|inacceptable|scandal\w*|honteu\w*|honte|nul|nulle|lamentable|deplorable|ras le bol|marre|en colere|furieu\w*|decu|decue|decevant|n'importe quoi|incompetent\w*|jamais plus|plus jamais|pire service|tres mecontent|mecontent\w*|pas serieux|pas normal)\b/,
    /\b(unacceptable|disappointed|angry|furious|terrible|worst|ridiculous|disgrace\w*|fed up)\b/,
  ],
  wismo: [
    /\b(ou en est|ou en ai|ou est|ou se trouve|des nouvelles|news|any update|toujours rien|bien partie?|est partie?|arriver|recoi\w*|quand (vais|est-ce|recevrai|arrive|sera|vais-je)|suivi|suivre|tracking|track|livraison|livre|livree|expedi\w*|envoye\w*|colis|transporteur|retard|en retard|statut|status|point relais|relais|recu|recevoir|arrive|arrivee|where is|when will|shipped|delivery|delivered|late|delay\w*|parcel|package)\b/,
  ],
  order_info: [/\b(commande|order|articles?|produits?|contenu|facture|montant|confirmation|confirmee|etat)\b/],
  thanks: [/^(merci|merci beaucoup|merci bcp|ok merci bcp|thanks|thx|thank you|super merci|parfait merci|ok merci|top merci)[ !.]*$/],
  greeting: [/^(bonjour|bonsoir|salut|hello|hi|hey|coucou)[ !.,]*$/],
};

const PRIORITY = [
  'injection', 'refund', 'return', 'dispute', 'damaged', 'missing_item', 'cancel', 'quote',
  'maintenance', 'unhappy', 'wismo', 'order_info', 'thanks', 'greeting',
];
const SENSITIVE = new Set(['refund', 'return', 'dispute', 'damaged', 'missing_item', 'cancel', 'quote']);

function classify(text) {
  const norm = normalizeForMatch(text);
  const matched = [];
  for (const intent of PRIORITY) {
    if (KEYWORDS[intent].some((re) => re.test(norm))) matched.push(intent);
  }
  return { intent: matched[0] || 'unknown', matched, normalized: norm };
}

function parseSatisfaction(msg) {
  if (msg.button_payload === 'SAT_YES') return 'yes';
  if (msg.button_payload === 'SAT_NO') return 'no';
  const n = normalizeForMatch(msg.text).replace(/[!.\s]+$/g, '');
  if (/^(oui|yes|ouais|oui merci|oui parfait|parfait|tres bien|super|ok|👍)$/.test(n)) return 'yes';
  if (/^(non|no|pas vraiment|pas du tout|non merci|bof|👎)$/.test(n)) return 'no';
  return null;
}

function wordCount(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

// ---------- Décision ----------
// msg : NormalizedMessage ; db : résultat de agent.begin_turn ; settings : Réglages
// Renvoie un objet "décision" fusionné ensuite dans le contexte du workflow.
function decide(msg, db, settings) {
  const state = (db && db.state) || { state: 'idle' };
  const base = {
    route: 'continue',
    intent: 'unknown',
    order_ref: null,
    email: null,
    need_lookup: false,
    need_draft: false,
    reply_key: null,
    case: null,
    next_state: {
      state: state.state || 'idle',
      pending_order_ref: state.pending_order_ref || null,
      pending_email: state.pending_email || null,
      last_order_ref: state.last_order_ref || null,
      triage: state.triage || null,
      last_bot_reply: null,
      ai_disclosed: !!state.ai_disclosed,
    },
    outcome: null,
  };
  const out = (patch) => Object.assign(base, patch);
  const handoff = (reason, replyKey, extra) => out(Object.assign({
    reply_key: replyKey,
    case: { case_type: 'H', reason },
    next_state: Object.assign(base.next_state, { state: 'handed_over' }),
    outcome: `handoff_${reason}`,
  }, extra || {}));

  if (!db || db.duplicate) return out({ route: 'ignore', outcome: 'duplicate' });

  if (db.blocked) {
    if (db.new_block) {
      return out({
        reply_key: 'rate_limited',
        case: { case_type: 'H', reason: 'rate_limit', status: 'info', block_minutes: db.block_minutes },
        outcome: 'rate_limited',
      });
    }
    return out({ route: 'ignore', outcome: 'rate_limited_silent' });
  }

  if (msg.msg_type !== 'text' && msg.msg_type !== 'button') {
    return out({ reply_key: 'non_text', outcome: 'non_text' });
  }
  const text = String(msg.text || '').slice(0, 1500).trim();
  if (!text && msg.msg_type !== 'button') return out({ reply_key: 'non_text', outcome: 'empty' });

  const cls = classify(text);
  base.intent = cls.intent;
  const refs = extractOrderRefs(text);
  const emails = extractEmails(text);

  // 1. Injection : transfert, AUCUNE recherche
  if (cls.intent === 'injection') return handoff('injection', 'handoff_generic');

  // 2. États en cours
  if (state.state === 'awaiting_satisfaction') {
    const sat = parseSatisfaction(Object.assign({}, msg, { text }));
    if (sat === 'yes') {
      return out({ intent: 'satisfaction', reply_key: 'satisfied', outcome: 'satisfied',
        next_state: Object.assign(base.next_state, { state: 'idle' }) });
    }
    if (sat === 'no') {
      return out({ intent: 'satisfaction', reply_key: 'ask_reason', outcome: 'unsatisfied',
        next_state: Object.assign(base.next_state, { state: 'awaiting_reason' }) });
    }
  }
  if (state.state === 'awaiting_reason' && text) {
    return out({
      intent: 'unhappy',
      reply_key: 'apology_handover',
      need_draft: true,
      case: { case_type: 'E', reason: 'unhappy_after_answer' },
      next_state: Object.assign(base.next_state, { state: 'handed_over' }),
      outcome: 'escalated_unhappy',
    });
  }
  if (state.state === 'triage' && text) {
    const triage = Object.assign({}, state.triage || {}, {
      description: text,
      order_ref: refs[0] || (state.triage && state.triage.order_ref) || null,
    });
    return out({
      intent: 'maintenance',
      order_ref: triage.order_ref,
      reply_key: 'maintenance_done',
      case: { case_type: 'H', reason: 'maintenance', triage },
      next_state: Object.assign(base.next_state, { state: 'handed_over', triage: null }),
      outcome: 'handoff_maintenance',
    });
  }

  // 3. Demandes sensibles : jamais l'IA
  if (SENSITIVE.has(cls.intent)) {
    return handoff(cls.intent, 'handoff_sensitive', { order_ref: refs[0] || null });
  }

  // 4. Maintenance : triage
  if (cls.intent === 'maintenance') {
    if (refs.length && wordCount(text) >= 12) {
      return out({
        order_ref: refs[0],
        reply_key: 'maintenance_done',
        case: { case_type: 'H', reason: 'maintenance', triage: { description: text, order_ref: refs[0] } },
        next_state: Object.assign(base.next_state, { state: 'handed_over', triage: null }),
        outcome: 'handoff_maintenance',
      });
    }
    return out({
      reply_key: 'maintenance_ask',
      next_state: Object.assign(base.next_state, {
        state: 'triage', triage: { first_message: text, order_ref: refs[0] || null },
      }),
      outcome: 'triage_started',
    });
  }

  // 5. Mécontentement exprimé directement
  if (cls.intent === 'unhappy') {
    return out({
      reply_key: 'apology_handover',
      need_draft: true,
      order_ref: refs[0] || state.last_order_ref || null,
      case: { case_type: 'E', reason: 'unhappy_keyword' },
      next_state: Object.assign(base.next_state, { state: 'handed_over' }),
      outcome: 'escalated_unhappy',
    });
  }

  // 6. Suivi / information commande
  const hasIds = refs.length > 0 || emails.length > 0;
  const orderish = ['wismo', 'order_info'].includes(cls.intent) || hasIds || state.state === 'awaiting_ids';
  if (orderish) {
    if (refs.length > 1) return out({ reply_key: 'ask_one_order', outcome: 'asked_one_order' });
    const orderRef = refs[0] || state.pending_order_ref || null;
    const email = emails[0] || state.pending_email || null;
    if (orderRef && (db.locked_orders || []).includes(orderRef)) {
      return out({ order_ref: orderRef, reply_key: 'locked', outcome: 'locked' });
    }
    if (!orderRef || !email) {
      const key = !orderRef && !email ? 'ask_both' : (!orderRef ? 'ask_order_ref' : 'ask_email');
      return out({
        intent: cls.intent === 'unknown' ? 'order_info' : cls.intent,
        reply_key: key,
        next_state: Object.assign(base.next_state, {
          state: 'awaiting_ids', pending_order_ref: orderRef, pending_email: email,
        }),
        outcome: 'asked_ids',
      });
    }
    return out({
      intent: cls.intent === 'unknown' ? 'order_info' : cls.intent,
      order_ref: orderRef,
      email,
      need_lookup: true,
      next_state: Object.assign(base.next_state, {
        state: 'idle', pending_order_ref: orderRef, pending_email: email,
      }),
      outcome: 'lookup',
    });
  }

  if (cls.intent === 'thanks') return out({ reply_key: 'thanks', outcome: 'thanks' });
  if (cls.intent === 'greeting') return out({ reply_key: 'ask_both', outcome: 'greeting' });

  // 7. Inconnu : message très court -> on reformule ; sinon doute -> humain
  if (wordCount(text) <= 3) return out({ reply_key: 'clarify', outcome: 'clarify' });
  return handoff('doubt', 'handoff_generic');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeForMatch, extractOrderRefs, extractEmails, classify, parseSatisfaction, decide,
    KEYWORDS, SENSITIVE, PRIORITY,
  };
}
