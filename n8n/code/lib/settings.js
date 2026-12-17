// Propriétaire : R2 (relu par R5)
// Nœud « Réglages » : TOUS les paramètres de l'agent au même endroit.
// Les valeurs viennent des variables d'environnement du conteneur n8n (.env),
// jamais du workflow exporté : l'export ne contient donc aucun identifiant.

function envBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'oui', 'on'].includes(String(value).trim().toLowerCase());
}

function envInt(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

function envFloat(value, fallback) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function loadSettings(env) {
  env = env || {};
  const allowlist = String(env.SECURITY_ALLOWLIST || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    telegram_chat_id: String(env.TELEGRAM_MANAGER_CHAT_ID || '').trim(),
    telegram_manager_user_id: String(env.TELEGRAM_MANAGER_USER_ID || '').trim(),
    use_model: envBool(env.USE_MODEL, true),
    auto_send: envBool(env.AUTO_SEND, true),
    demo_mode: envBool(env.DEMO_MODE, false),
    security_allowlist: allowlist,
    rate_limit_per_minute: envInt(env.RATE_LIMIT_PER_MINUTE, 6),
    max_lookup_failures: 3,
    user_key_salt: String(env.USER_KEY_SALT || 'dev-salt-change-me'),
    llm_primary: env.LLM_PRIMARY || 'openai/gpt-oss-120b',
    llm_fallback: env.LLM_FALLBACK || 'openai/gpt-oss-20b',
    llm_draft_temperature: envFloat(env.LLM_DRAFT_TEMPERATURE, 0.3),
    odoo_base_url: (env.ODOO_BASE_URL || 'http://odoo:8069').replace(/\/+$/, ''),
    odoo_db: env.ODOO_DB || 'bullman',
    // 'meta' (Cloud API) ou '360dialog' (Sandbox de test, sans compte Meta)
    whatsapp_provider: String(env.WHATSAPP_PROVIDER || 'meta').trim().toLowerCase(),
    whatsapp_phone_number_id: String(env.WHATSAPP_PHONE_NUMBER_ID || '').trim(),
    whatsapp_graph_version: env.WHATSAPP_GRAPH_VERSION || 'v23.0',
    whatsapp_verify_signature: envBool(env.WHATSAPP_VERIFY_SIGNATURE, true),
    timezone: 'Europe/Paris',
  };
}

// Date du jour à Paris au format AAAA-MM-JJ (sert au vérificateur de dates)
function todayParis(now) {
  const d = now ? new Date(now) : new Date();
  const parts = new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// Encodage base64 UTF-8 de l'argument des fonctions SQL (voir db/agent_schema.sql)
function sqlArg(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = (typeof btoa === 'function') ? btoa(bin) : Buffer.from(bytes).toString('base64');
  if (!/^[A-Za-z0-9+/=]*$/.test(b64)) throw new Error('sqlArg: encodage inattendu');
  return b64;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { loadSettings, envBool, todayParis, sqlArg };
}
