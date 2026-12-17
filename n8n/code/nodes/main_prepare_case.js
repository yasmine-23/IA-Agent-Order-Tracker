// @owner R5
// @libs settings, manager
const ctx = $input.first().json;
const caseArg = buildCaseArg(ctx);
return [{ json: Object.assign({}, ctx, { case_arg: caseArg, db_arg: sqlArg(caseArg) }) }];
