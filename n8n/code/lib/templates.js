// Propriétaire : R4
// Gabarits de réponse SANS modèle (mode dégradé USE_MODEL=false).
// Ils n'utilisent que les champs du contrat order_lookup et passent eux aussi
// par le vérificateur avant envoi.

// Libellés FIXES des causes de retard (liste fermée côté Odoo)
const DELAY_REASON_LABEL = {
  carrier_incident: "en raison d'un incident chez le transporteur",
  supplier_stockout: "en raison d'une rupture chez notre fournisseur",
  weather: 'en raison de conditions météo défavorables',
  customs: "en raison d'un contrôle en douane",
  other: "en raison d'un imprévu logistique",
};

function frDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

function frTime(iso) {
  const m = /T(\d{2}):(\d{2})/.exec(String(iso || ''));
  return m ? `${m[1]}h${m[2]}` : null;
}

function shipmentSentence(s, multiple, index) {
  const who = multiple ? `Colis ${index + 1} : ` : '';
  const parts = [];
  if (s.shipment_state === 'cancelled') return null;
  if (s.delivered_at) {
    parts.push(`${who}votre colis a été livré le ${frDate(s.delivered_at)}.`);
    return parts.join('\n');
  }
  if (s.shipment_state === 'shipped') {
    let p = `${who}votre colis a été expédié le ${frDate(s.shipped_at)}`;
    if (s.carrier) p += ` avec ${s.carrier}`;
    parts.push(p + '.');
    if (s.tracking_ref) parts.push(`Numéro de suivi : ${s.tracking_ref}.`);
    if (s.tracking_url) parts.push(`Suivi en ligne : ${s.tracking_url}`);
    if (s.pickup_point) parts.push(`Il est disponible au point relais : ${s.pickup_point}.`);
    if (s.delay_status === 'delayed') {
      const reason = DELAY_REASON_LABEL[s.delay_reason];
      parts.push(reason ? `Il a pris du retard ${reason}.` : 'Il a pris du retard.');
    }
    if (s.last_location && s.last_location_at && !s.pickup_point) {
      parts.push(`Dernière position connue : ${s.last_location}, le ${frDate(s.last_location_at)} à ${frTime(s.last_location_at)}.`);
    }
    if (s.eta) parts.push(`Livraison estimée le ${frDate(s.eta)}.`);
    else if (s.eta_passed) parts.push('La date de livraison estimée est dépassée : un conseiller vérifie la situation.');
    return parts.join('\n');
  }
  if (s.shipment_state === 'ready_to_ship') {
    parts.push(`${who}votre colis est prêt à être expédié.`);
  } else {
    parts.push(`${who}votre colis est en préparation.`);
  }
  if (s.planned_ship_date) parts.push(`Expédition prévue le ${frDate(s.planned_ship_date)}.`);
  if (s.eta) parts.push(`Livraison estimée le ${frDate(s.eta)}.`);
  return parts.join('\n');
}

function templateReply(order) {
  if (!order) return null;
  const ref = order.order_ref;
  if (order.order_state === 'quotation' || order.order_state === 'quotation_sent') {
    return `La commande ${ref} est un devis : elle n'a pas encore été confirmée.`;
  }
  if (order.order_state === 'cancelled') return null; // jamais l'IA : transfert humain
  const ships = (order.shipments || []).filter((s) => s.shipment_state !== 'cancelled');
  const lines = [`Votre commande ${ref} est confirmée.`];
  if (!ships.length) {
    lines.push('Je n\'ai pas encore d\'information de livraison à vous communiquer.');
  } else {
    if (ships.length > 1) lines.push(`Elle est répartie en ${ships.length} colis.`);
    ships.forEach((s, i) => {
      const sentence = shipmentSentence(s, ships.length > 1, i);
      if (sentence) lines.push(sentence.charAt(0).toUpperCase() + sentence.slice(1));
    });
  }
  return lines.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { templateReply, frDate, frTime, DELAY_REASON_LABEL };
}
