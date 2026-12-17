// Propriétaire : R1
// Lecture du résultat de l'appel Odoo JSON-2 (sale.order/bullman_order_lookup)
// et décision qui en découle. Aucune information ne permet de savoir si c'est
// le numéro ou l'e-mail qui est faux : la réponse au client est identique.

/* global sqlArg */

function buildOdooRequest(ctx, settings) {
  return {
    url: `${settings.odoo_base_url}/json/2/sale.order/bullman_order_lookup`,
    database: settings.odoo_db,
    body: { name: ctx.order_ref, email: ctx.email },
  };
}

// http : sortie du nœud HTTP Request (réponse complète, format texte, ne jamais échouer)
function afterLookup(ctx, http) {
  const status = http && (http.statusCode || http.status);
  let body = http && (http.body !== undefined ? http.body : http.data);
  if (status === 200) {
    try {
      if (typeof body === 'string') body = JSON.parse(body);
    } catch (e) {
      body = undefined;
    }
  }
  if (status !== 200 || body === undefined) {
    return {
      lookup: { status: 'error', http_status: status || null },
      reply_key: 'service_unavailable',
      case: { case_type: 'H', reason: 'odoo_unavailable' },
      next_state: Object.assign({}, ctx.next_state, { state: 'handed_over' }),
      outcome: 'odoo_error',
      record_lookup: null,
    };
  }
  const found = body !== null && typeof body === 'object' && body.order_ref === ctx.order_ref;
  const patch = {
    lookup: { status: found ? 'found' : 'not_found' },
    record_lookup: { user_key: ctx.msg.user_key, order_ref: ctx.order_ref, found, max_failures: 3 },
  };
  if (!found) {
    return Object.assign(patch, {
      order: null,
      reply_key: 'not_found',
      // on oublie la paire refusée : le client doit la redonner
      next_state: Object.assign({}, ctx.next_state, { state: 'awaiting_ids', pending_order_ref: null, pending_email: null }),
      outcome: 'not_found',
    });
  }
  if (body.order_state === 'cancelled') {
    return Object.assign(patch, {
      order: body,
      reply_key: 'handoff_cancelled',
      case: { case_type: 'H', reason: 'cancelled_order' },
      next_state: Object.assign({}, ctx.next_state, { state: 'handed_over', last_order_ref: body.order_ref }),
      outcome: 'handoff_cancelled_order',
    });
  }
  return Object.assign(patch, {
    order: body,
    need_agent: true,
    next_state: Object.assign({}, ctx.next_state, { last_order_ref: body.order_ref }),
  });
}

// Après agent.record_lookup : verrou au 3e échec sur la même commande
function afterLockCheck(ctx, dbResult) {
  if (dbResult && dbResult.new_lock) {
    return {
      reply_key: 'locked',
      case: { case_type: 'H', reason: 'lookup_locked', status: 'info' },
      outcome: 'locked_after_failures',
    };
  }
  return {};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildOdooRequest, afterLookup, afterLockCheck };
}
