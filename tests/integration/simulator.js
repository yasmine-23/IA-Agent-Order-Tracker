// Propriétaire : R5 (avec R2)
// Mini-interpréteur des workflows n8n EXPORTÉS : il exécute les vrais nœuds Code
// générés, évalue les expressions des nœuds IF / Postgres / HTTP / Telegram, suit
// les connexions du JSON et parle à une vraie base PostgreSQL « agent » et au vrai
// Odoo de test. Seuls Groq, WhatsApp et Telegram sont simulés (aucun quota consommé).
// But : vérifier le câblage et la logique de bout en bout AVANT l'import dans n8n.
// Il ne remplace pas les tests dans n8n (étape 11) : il les rend plus rapides à réussir.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

class Simulator {
  constructor(workflowFile, opts) {
    this.wf = JSON.parse(fs.readFileSync(workflowFile, 'utf8'));
    this.byName = Object.fromEntries(this.wf.nodes.map((n) => [n.name, n]));
    this.opts = opts; // { env, pg: {db, host, user}, http(url, body, headers) => {statusCode, body} }
  }

  evalExpr(value, ctx) {
    if (typeof value !== 'string' || !value.startsWith('=')) return value;
    const src = value.slice(1);
    const whole = /^\{\{([\s\S]+)\}\}$/.exec(src.trim());
    const run = (expr) => new Function('$json', '$', '$env', '$execution', `return (${expr});`)(ctx.$json, ctx.$, this.opts.env, ctx.$execution);
    if (whole && src.trim().indexOf('{{', 2) === -1) return run(whole[1]);
    return src.replace(/\{\{([\s\S]+?)\}\}/g, (_, e) => String(run(e)));
  }

  async run(triggerName, triggerItems) {
    const outputs = {};
    const trace = [];
    const calls = { http: [], telegram: [], respond: [] };
    const execution = { id: `sim-${Date.now()}-${Math.floor(Math.random() * 1e6)}` };
    const $ = (name) => ({
      first: () => {
        if (!outputs[name]) throw new Error(`$('${name}') : nœud non exécuté`);
        return outputs[name][0];
      },
      all: () => outputs[name] || [],
      get isExecuted() { return !!outputs[name]; },
    });
    const queue = [];
    const pushNext = (name, branches) => {
      const conns = (this.wf.connections[name] || {}).main || [];
      branches.forEach((items, i) => {
        if (!items || !items.length) return;
        (conns[i] || []).forEach((c) => queue.push([c.node, items]));
      });
    };
    outputs[triggerName] = triggerItems;
    trace.push(triggerName);
    pushNext(triggerName, [triggerItems]);

    let guard = 0;
    while (queue.length) {
      if (++guard > 200) throw new Error('boucle infinie ?');
      const [name, items] = queue.shift();
      const node = this.byName[name];
      const ctx = { $json: items[0].json, $, $execution: execution };
      const p = node.parameters;
      let branches;
      switch (node.type) {
        case 'n8n-nodes-base.code': {
          const fn = new AsyncFunction('$input', '$', '$env', '$execution', 'Buffer', p.jsCode);
          const helpers = { getBinaryDataBuffer: async () => Buffer.from(items[0].binary.data.data, 'base64') };
          const res = await fn.call({ helpers }, { first: () => items[0], all: () => items }, $, this.opts.env, execution, Buffer);
          branches = [res || []];
          break;
        }
        case 'n8n-nodes-base.if': {
          const cond = p.conditions.conditions[0];
          const v = this.evalExpr(cond.leftValue, ctx);
          branches = v === true ? [items, []] : [[], items];
          break;
        }
        case 'n8n-nodes-base.postgres': {
          const q = this.evalExpr(p.query, ctx);
          const out = execFileSync('psql', ['-h', this.opts.pg.host, '-U', this.opts.pg.user, '-d', this.opts.pg.db, '-tA', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();
          branches = [[{ json: { result: JSON.parse(out) } }]];
          break;
        }
        case 'n8n-nodes-base.httpRequest': {
          const url = this.evalExpr(p.url, ctx);
          const body = JSON.parse(this.evalExpr(p.jsonBody, ctx));
          const headers = {};
          ((p.headerParameters || {}).parameters || []).forEach((h) => { headers[h.name] = this.evalExpr(h.value, ctx); });
          calls.http.push({ node: name, url, body });
          const r = await this.opts.http(url, body, headers, name);
          // même forme que n8n (réponse complète + format texte : le corps est dans « data »)
          branches = [[{ json: { statusCode: r.statusCode, statusMessage: '', headers: {}, data: r.body } }]];
          break;
        }
        case 'n8n-nodes-base.telegram': {
          if (p.operation === 'answerQuery') {
            calls.telegram.push({ node: name, answer: this.evalExpr(p.queryId, ctx) });
          } else {
            const buttons = p.inlineKeyboard ? p.inlineKeyboard.rows[0].row.buttons.map((b) => ({ text: b.text, data: this.evalExpr(b.additionalFields.callback_data, ctx) })) : null;
            calls.telegram.push({ node: name, chat_id: String(this.evalExpr(p.chatId, ctx)), text: this.evalExpr(p.text, ctx), buttons });
          }
          branches = [[{ json: { ok: true, result: { message_id: calls.telegram.length } } }]];
          break;
        }
        case 'n8n-nodes-base.respondToWebhook': {
          calls.respond.push({ code: p.options.responseCode, body: this.evalExpr(p.responseBody, ctx) });
          branches = [[]];
          break;
        }
        default:
          throw new Error(`type de nœud non simulé : ${node.type}`);
      }
      outputs[name] = branches.find((b) => b && b.length) || outputs[name] || null;
      if (!outputs[name]) delete outputs[name];
      trace.push(name);
      pushNext(name, branches);
    }
    return { outputs, trace, calls, execution_id: execution.id };
  }
}

module.exports = { Simulator };
