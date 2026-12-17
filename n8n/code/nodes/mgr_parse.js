// @owner R5
// @libs settings, manager
// Seuls le chat_id ET l'expéditeur autorisés passent ; tout le reste est ignoré sans réponse.
const settings = loadSettings($env);
const parsed = parseManagerUpdate($input.first().json, settings);
if (!parsed.authorized) return [];
return [{ json: { settings, parsed, execution_id: $execution.id, db_arg: sqlArg({ case_id: parsed.case_id || 'NONE' }) } }];
