// Propriétaire : R4
// Préparation des appels au modèle (Groq, API compatible OpenAI), lecture des
// réponses, mode dégradé et décision finale après vérification.
// Le modèle ne reçoit AUCUN outil : il rédige seulement à partir de la ligne
// Odoo déjà lue par le code. Il n'envoie jamais rien lui-même.

/* global PROMPTS, verify, templateReply, fixed, checksLabel */

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

function promptText(name, provided) {
  if (provided) return provided;
  if (typeof PROMPTS !== 'undefined' && PROMPTS[name]) return PROMPTS[name];
  throw new Error(`Prompt « ${name} » introuvable`);
}

function trimHistory(history) {
  return (history || []).slice(-6).map((h) => ({ role: h.role, text: String(h.text || '').slice(0, 300) }));
}

function buildAgentRequest(ctx, model, systemPrompt) {
  const payload = {
    date_du_jour: ctx.today,
    message_client: String((ctx.msg && ctx.msg.text) || '').slice(0, 1000),
    historique: trimHistory(ctx.db && ctx.db.history),
    commande: ctx.order,
  };
  return {
    model,
    temperature: 0,
    max_completion_tokens: 700,
    reasoning_effort: 'low',
    include_reasoning: false,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: promptText('system', systemPrompt) },
      { role: 'user', content: JSON.stringify(payload) },
    ],
  };
}

function buildDraftRequest(ctx, model, temperature, draftPrompt) {
  const payload = {
    raison_du_mecontentement: String((ctx.msg && ctx.msg.text) || '').slice(0, 1000),
    derniere_reponse_du_bot: (ctx.db && ctx.db.state && ctx.db.state.last_bot_reply) || null,
    commande_concernee: ctx.order_ref || (ctx.db && ctx.db.state && ctx.db.state.last_order_ref) || null,
  };
  return {
    model,
    temperature,
    max_completion_tokens: 500,
    reasoning_effort: 'low',
    include_reasoning: false,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: promptText('draft', draftPrompt) },
      { role: 'user', content: JSON.stringify(payload) },
    ],
  };
}

function stripFences(s) {
  return String(s || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
}

// http : sortie du nœud HTTP Request en mode « réponse complète, texte, ne jamais échouer »
function parseGroqResponse(http) {
  const res = { ok: false, retryable: false, error: null, content: null, tokens_in: 0, tokens_out: 0, model: null };
  const status = http && (http.statusCode || http.status);
  if (!status) {
    res.retryable = true;
    res.error = 'network_or_timeout';
    return res;
  }
  if (status === 429 || status >= 500) {
    res.retryable = true;
    res.error = status === 429 ? 'rate_limited_429' : `server_${status}`;
    return res;
  }
  if (status !== 200) {
    res.error = `http_${status}`;
    return res;
  }
  let body = http.body !== undefined ? http.body : http.data;
  try {
    if (typeof body === 'string') body = JSON.parse(body);
  } catch (e) {
    res.error = 'invalid_json_body';
    return res;
  }
  res.model = body && body.model;
  if (body && body.usage) {
    res.tokens_in = body.usage.prompt_tokens || 0;
    res.tokens_out = body.usage.completion_tokens || 0;
  }
  const content = body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
  if (!content || !String(content).trim()) {
    res.retryable = true;
    res.error = 'empty_output';
    return res;
  }
  try {
    res.content = JSON.parse(stripFences(content));
  } catch (e) {
    res.error = 'output_not_json';
    return res;
  }
  res.ok = true;
  return res;
}

// Décision finale après l'appel (ou après le gabarit en mode USE_MODEL=false)
function finalizeAgentReply(ctx, parsed, settings, usedTemplate) {
  const order = ctx.order;
  const patch = { agent: Object.assign({}, ctx.agent || {}) };
  const a = patch.agent;
  a.template = !!usedTemplate;

  let reply = null;
  let declared = [];
  if (usedTemplate) {
    reply = templateReply(order);
    a.model = 'templates';
  } else if (parsed && parsed.ok) {
    reply = typeof parsed.content.reply === 'string' ? parsed.content.reply.trim() : '';
    declared = Array.isArray(parsed.content.facts) ? parsed.content.facts.slice(0, 20) : [];
    if (parsed.content.needs_human === true) {
      return Object.assign(patch, {
        reply_key: 'blocked_reply',
        case: { case_type: 'H', reason: 'model_doubt', draft: reply || null },
        next_state: Object.assign({}, ctx.next_state, { state: 'handed_over' }),
        outcome: 'model_doubt',
      });
    }
  }

  if (!reply) {
    a.status = 'degraded';
    return Object.assign(patch, {
      reply_key: 'service_unavailable',
      case: { case_type: 'H', reason: 'llm_unavailable', error: parsed && parsed.error },
      next_state: Object.assign({}, ctx.next_state, { state: 'handed_over' }),
      outcome: 'llm_unavailable',
    });
  }

  const result = verify(reply, order, ctx.today, { declaredFacts: declared });
  a.reply = reply;
  a.evidence = result.evidence;
  a.checks = result.checks;
  a.checks_label = checksLabel(result);

  if (!result.ok) {
    a.status = 'blocked';
    return Object.assign(patch, {
      reply_key: 'blocked_reply',
      case: { case_type: 'H', reason: 'verification_failed', draft: reply, evidence: result },
      next_state: Object.assign({}, ctx.next_state, { state: 'handed_over' }),
      outcome: 'blocked_by_verifier',
    });
  }

  if (!settings.auto_send) {
    a.status = 'pending_validation';
    return Object.assign(patch, {
      reply_key: 'pending_validation',
      case: { case_type: 'V', reason: 'validation', draft: reply, evidence: result },
      next_state: Object.assign({}, ctx.next_state, { state: 'handed_over' }),
      outcome: 'pending_validation',
    });
  }

  a.status = 'ok';
  return Object.assign(patch, {
    reply_key: null,
    client_reply: { text: reply, ask_satisfaction: true },
    next_state: Object.assign({}, ctx.next_state, { state: 'awaiting_satisfaction', last_order_ref: order.order_ref }),
    outcome: 'answered',
  });
}

function parseDraft(parsed, ctx) {
  if (!parsed || !parsed.ok || !parsed.content || typeof parsed.content.draft !== 'string' || !parsed.content.draft.trim()) {
    return { text: null, warnings: [parsed && parsed.error ? `brouillon indisponible (${parsed.error})` : 'brouillon indisponible'] };
  }
  const text = parsed.content.draft.trim();
  // Le brouillon est relu par le gérant, mais on lui signale tout fait non vérifiable
  const check = verify(text, null, ctx.today, {});
  return { text, warnings: check.checks.failed.map((f) => `${f.fact} (${f.reason})`) };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    GROQ_URL, buildAgentRequest, buildDraftRequest, parseGroqResponse, finalizeAgentReply, parseDraft, stripFences,
  };
}
