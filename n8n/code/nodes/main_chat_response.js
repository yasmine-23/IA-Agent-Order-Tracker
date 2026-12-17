// @owner R2
// Dernier nœud : sa sortie est la réponse affichée dans le chat de test n8n
const ctx = $('Préparer fin de tour').first().json.ctx;
const text = (ctx.send && ctx.send.text) || '…';
return [{ json: { output: text, text, outcome: ctx.outcome, case_id: ctx.case_id || null } }];
