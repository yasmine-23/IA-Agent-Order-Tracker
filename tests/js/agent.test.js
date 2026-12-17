// Propriétaire : R4 — lancer : node --test tests/js
// Les réponses du modèle sont des FIXTURES enregistrées : aucun appel réseau,
// aucun quota Groq consommé par les tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// dans n8n ces fonctions sont collées dans le même nœud ; ici on les rend globales
Object.assign(global, require('../../n8n/code/lib/verifier.js'), require('../../n8n/code/lib/templates.js'), require('../../n8n/code/lib/messages.js'));
global.PROMPTS = {
  system: fs.readFileSync(path.join(__dirname, '../../prompts/system_v1.md'), 'utf8'),
  draft: fs.readFileSync(path.join(__dirname, '../../prompts/draft_unhappy_v1.md'), 'utf8'),
};
const A = require('../../n8n/code/lib/agent.js');

const S1 = require('../../fixtures/orders/S00001.json');
const settings = { auto_send: true, llm_primary: 'openai/gpt-oss-120b', llm_draft_temperature: 0.3 };
const ctx = (patch) => Object.assign({
  today: '2026-12-16', msg: { text: 'Où est ma commande S00001 ?' }, order: S1,
  db: { history: [], state: { state: 'idle' } }, next_state: { state: 'idle' },
}, patch || {});
const groq = (content, status) => ({
  statusCode: status || 200,
  body: JSON.stringify({ model: 'openai/gpt-oss-120b', usage: { prompt_tokens: 1450, completion_tokens: 210 }, choices: [{ message: { content } }] }),
});
const llmFixture = (name) => fs.readFileSync(path.join(__dirname, `../../fixtures/llm_outputs/${name}.json`), 'utf8');

test('requête : température 0, sortie JSON, aucun outil, commande fournie', () => {
  const req = A.buildAgentRequest(ctx(), 'openai/gpt-oss-120b');
  assert.equal(req.temperature, 0);
  assert.equal(req.response_format.type, 'json_object');
  assert.equal(req.tools, undefined);
  assert.match(req.messages[0].content, /N'invente rien/);
  assert.equal(JSON.parse(req.messages[1].content).commande.order_ref, 'S00001');
});

test('brouillon : température du réglage, pas de données Odoo complètes', () => {
  const req = A.buildDraftRequest(ctx({ msg: { text: 'Toujours rien reçu !' } }), 'openai/gpt-oss-120b', 0.3);
  assert.equal(req.temperature, 0.3);
  assert.equal(JSON.parse(req.messages[1].content).commande, undefined);
});

test('lecture : 429 et 5xx => repli ; sortie vide => repli ; 400 => pas de repli', () => {
  assert.equal(A.parseGroqResponse({ statusCode: 429, body: '{}' }).retryable, true);
  assert.equal(A.parseGroqResponse({ statusCode: 503, body: '' }).retryable, true);
  assert.equal(A.parseGroqResponse({}).retryable, true);
  assert.equal(A.parseGroqResponse(groq('')).retryable, true);
  assert.equal(A.parseGroqResponse({ statusCode: 400, body: '{}' }).retryable, false);
  const ok = A.parseGroqResponse(groq('```json\n{"reply":"x","facts":[]}\n```'));
  assert.equal(ok.ok, true);
  assert.equal(ok.tokens_in, 1450);
});

test('réponse correcte du modèle => envoyée avec question de satisfaction', () => {
  const p = A.parseGroqResponse(groq(llmFixture('S00001_good')));
  const out = A.finalizeAgentReply(ctx(), p, settings, false);
  assert.equal(out.outcome, 'answered', JSON.stringify(out.agent.checks));
  assert.equal(out.client_reply.ask_satisfaction, true);
  assert.equal(out.next_state.state, 'awaiting_satisfaction');
  assert.ok(out.agent.evidence.length >= 4);
});

for (const name of ['S00001_invented_date', 'S00001_invented_tracking', 'S00001_wrong_state', 'S00001_followed_injection']) {
  test(`réponse fautive (${name}) => bloquée, message fixe, cas pour le gérant`, () => {
    const p = A.parseGroqResponse(groq(llmFixture(name)));
    const out = A.finalizeAgentReply(ctx(), p, settings, false);
    assert.equal(out.outcome, 'blocked_by_verifier');
    assert.equal(out.reply_key, 'blocked_reply');
    assert.equal(out.case.reason, 'verification_failed');
    assert.equal(out.client_reply, undefined, 'rien de rédigé par le modèle n\'est envoyé');
  });
}

test('le modèle signale un doute => humain', () => {
  const p = A.parseGroqResponse(groq('{"reply":"Je ne sais pas.","facts":[],"needs_human":true}'));
  assert.equal(A.finalizeAgentReply(ctx(), p, settings, false).outcome, 'model_doubt');
});

test('quota épuisé sur les deux modèles => message fixe', () => {
  const out = A.finalizeAgentReply(ctx(), A.parseGroqResponse({ statusCode: 429, body: '{}' }), settings, false);
  assert.equal(out.reply_key, 'service_unavailable');
  assert.equal(out.case.reason, 'llm_unavailable');
});

test('mode sans modèle (USE_MODEL=false) => gabarit vérifié', () => {
  const out = A.finalizeAgentReply(ctx(), null, settings, true);
  assert.equal(out.outcome, 'answered');
  assert.equal(out.agent.model, 'templates');
  assert.match(out.client_reply.text, /6A24031512345/);
});

test('AUTO_SEND=false => rien n\'est envoyé, le gérant valide (cas V)', () => {
  const p = A.parseGroqResponse(groq(llmFixture('S00001_good')));
  const out = A.finalizeAgentReply(ctx(), p, Object.assign({}, settings, { auto_send: false }), false);
  assert.equal(out.reply_key, 'pending_validation');
  assert.equal(out.case.case_type, 'V');
  assert.ok(out.case.draft);
});

test('brouillon gérant : faits non vérifiables signalés', () => {
  const d = A.parseDraft(A.parseGroqResponse(groq('{"draft":"Toutes nos excuses, votre colis arrivera le 20/12/2026."}')), ctx());
  assert.ok(d.text);
  assert.ok(d.warnings.length >= 1);
  const none = A.parseDraft(A.parseGroqResponse({ statusCode: 429, body: '' }), ctx());
  assert.equal(none.text, null);
});
