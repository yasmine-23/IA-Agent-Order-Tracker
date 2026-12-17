// @owner R2
// @libs settings
// Nœud « Réglages » : un seul endroit pour les paramètres (lus dans l'environnement)
const settings = loadSettings($env);
const msg = $input.first().json.msg;
const ctx = { msg, settings, today: todayParis(), started_at: Date.now(), execution_id: $execution.id, usage: { llm_calls: 0, tokens_in: 0, tokens_out: 0, model: null } };
const arg = { user_key: msg.user_key, msg_id: msg.msg_id, allowlisted: msg.allowlisted, max_per_minute: settings.rate_limit_per_minute };
return [{ json: { ctx, db_arg: sqlArg(arg) } }];
