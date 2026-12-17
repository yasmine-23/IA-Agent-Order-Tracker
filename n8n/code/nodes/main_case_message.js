// @owner R5
// @libs manager
const ctx = $('Préparer cas').first().json;
const caseId = ($input.first().json.result || {}).case_id;
const a = ctx.case_arg;
const text = formatCaseMessage(caseId, a, ctx);
let buttons = 'close';
if (a.status === 'info') buttons = 'none';
else if ((a.case_type === 'E' || a.case_type === 'V') && a.draft) buttons = 'draft';
const out = Object.assign({}, ctx, { case_id: caseId, manager_text: text, manager_buttons: buttons, has_manager: !!ctx.settings.telegram_chat_id });
delete out.db_arg;
return [{ json: out }];
