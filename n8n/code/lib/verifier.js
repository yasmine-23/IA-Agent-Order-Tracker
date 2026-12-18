// Propriétaire : R4
// VÉRIFICATEUR PAR CODE : garde-fou central, exécuté avant TOUT envoi au client.
//
// Il relit la réponse rédigée (par le modèle ou par un gabarit), en extrait
// lui-même chaque fait (dates, heures, numéros de commande et de suivi, liens,
// transporteurs, montants, états, causes de retard, lieux) SANS se fier à la
// liste de faits déclarée par le modèle, et vérifie que chacun existe dans la
// ligne Odoo lue (contrat order_lookup).
// Un seul fait non traçable => la réponse est BLOQUÉE (le client reçoit un
// message fixe et le gérant reçoit un cas).
//
// Sortie : { ok, checks: { passed, total, failed: [...] }, evidence: [...] }

const MONTHS = {
  janvier: 1, janv: 1, january: 1, jan: 1,
  fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2,
  mars: 3, march: 3, mar: 3,
  avril: 4, avr: 4, april: 4, apr: 4,
  mai: 5, may: 5,
  juin: 6, june: 6, jun: 6,
  juillet: 7, juil: 7, july: 7, jul: 7,
  aout: 8, august: 8, aug: 8,
  septembre: 9, sept: 9, september: 9, sep: 9,
  octobre: 10, oct: 10, october: 10,
  novembre: 11, nov: 11, november: 11,
  decembre: 12, dec: 12, december: 12,
};
const MONTH_ALT = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');

const KNOWN_CARRIERS = [
  'colissimo', 'chronopost', 'dhl', 'ups', 'fedex', 'gls', 'dpd', 'tnt', 'geodis', 'mondial relay',
  'la poste', 'relais colis', 'schenker', 'kuehne', 'heppner', 'dachser', 'xpo', 'db schenker', 'amazon logistics',
];

const FIELD = {
  order_ref: 'sale.order.name',
  order_state: 'sale.order.state',
  order_date: 'sale.order.date_order',
  commitment_date: 'sale.order.commitment_date',
  amount_total: 'sale.order.amount_total',
  shipped_at: 'stock.picking.date_done',
  planned_ship_date: 'stock.picking.scheduled_date',
  eta: 'stock.picking.bullman_expected_delivery_date',
  delivered_at: 'stock.picking.bullman_delivered_at',
  last_location_at: 'stock.picking.bullman_last_location_at',
  last_location: 'stock.picking.bullman_last_location',
  tracking_ref: 'stock.picking.carrier_tracking_ref',
  tracking_url: 'stock.picking.bullman_tracking_url',
  carrier: 'stock.picking.carrier_id',
  shipment_state: 'stock.picking.state',
  delay_status: 'stock.picking.bullman_delay_status',
  delay_reason: 'stock.picking.bullman_delay_reason',
  pickup_point: 'stock.picking.bullman_pickup_point',
  shipment_ref: 'stock.picking.name',
};

const PHONE_RE = /(?<![A-Za-z0-9])(?:\+|00)\d[\d\s.-]{7,}\d(?![A-Za-z0-9])|(?<![A-Za-z0-9])0[1-9](?:[\s.-]?\d{2}){4}(?![A-Za-z0-9])/g;

function norm(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/ | /g, ' ')
    .toLowerCase();
}

function pad(n) { return String(n).padStart(2, '0'); }

function dateParts(iso) {
  // accepte AAAA-MM-JJ ou AAAA-MM-JJTHH:MM...
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(iso || ''));
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] !== undefined ? +m[4] : null, mi: m[5] !== undefined ? +m[5] : null };
}

// ---------- Index des valeurs autorisées (tirées de la ligne Odoo) ----------
function buildIndex(order, today) {
  const idx = {
    orderRefs: [], dates: [], times: [], tracking: [], urls: [], carriers: [], amounts: [],
    currency: null, shipments: [], order: order || null, today,
    lastLocations: [], pickupPoints: [], freeTokens: new Set(),
  };
  if (!order) return idx;
  idx.orderRefs.push({ value: order.order_ref, field: `order_ref -> ${FIELD.order_ref}` });
  const addDate = (iso, key, label, kind) => {
    const p = dateParts(iso);
    if (!p) return;
    idx.dates.push({ y: p.y, mo: p.mo, d: p.d, iso: `${p.y}-${pad(p.mo)}-${pad(p.d)}`, field: `${label} -> ${FIELD[key]}`, kind });
    if (p.h !== null) idx.times.push({ h: p.h, mi: p.mi, field: `${label} -> ${FIELD[key]}` });
  };
  if (order.amount_total !== undefined && order.amount_total !== null) {
    idx.amounts.push({ value: Number(order.amount_total), field: `amount_total -> ${FIELD.amount_total}` });
  }
  idx.currency = order.currency || null;
  (order.shipments || []).forEach((s, i) => {
    const p = `shipments[${i}]`;
    addDate(s.shipped_at, 'shipped_at', `${p}.shipped_at`, 'past');
    addDate(s.planned_ship_date, 'planned_ship_date', `${p}.planned_ship_date`, 'estimate');
    addDate(s.eta, 'eta', `${p}.eta`, 'estimate');
    addDate(s.delivered_at, 'delivered_at', `${p}.delivered_at`, 'past');
    addDate(s.last_location_at, 'last_location_at', `${p}.last_location_at`, 'past');
    if (s.tracking_ref) idx.tracking.push({ value: s.tracking_ref, field: `${p}.tracking_ref -> ${FIELD.tracking_ref}` });
    if (s.shipment_ref) idx.tracking.push({ value: s.shipment_ref, field: `${p}.shipment_ref -> ${FIELD.shipment_ref}` });
    if (s.tracking_url) idx.urls.push({ value: s.tracking_url, field: `${p}.tracking_url -> ${FIELD.tracking_url}` });
    if (s.carrier) idx.carriers.push({ value: s.carrier, field: `${p}.carrier -> ${FIELD.carrier}` });
    if (s.last_location) idx.lastLocations.push({ value: s.last_location, field: `${p}.last_location -> ${FIELD.last_location}` });
    if (s.pickup_point) idx.pickupPoints.push({ value: s.pickup_point, field: `${p}.pickup_point -> ${FIELD.pickup_point}` });
    idx.shipments.push(Object.assign({ path: p }, s));
  });
  // dates de commande ajoutées APRÈS celles des colis : la preuve cite le champ le plus précis
  addDate(order.commitment_date, 'commitment_date', 'commitment_date', 'estimate');
  addDate(order.order_date, 'order_date', 'order_date', 'past');
  // Mots déjà présents dans les données (noms de produits, lieux...) : pas des numéros inventés
  const harvest = (v) => String(v || '').split(/[^A-Za-z0-9]+/).forEach((t) => t && idx.freeTokens.add(t.toUpperCase()));
  (order.lines || []).forEach((l) => harvest(l.product));
  idx.lastLocations.forEach((l) => harvest(l.value));
  idx.pickupPoints.forEach((l) => harvest(l.value));
  return idx;
}

// ---------- Extraction depuis la réponse ----------
function stripSpans(text, re, collector) {
  return text.replace(re, (m) => { if (collector) collector.push(m); return ' '.repeat(m.length); });
}

function parseAmount(raw) {
  let s = raw.replace(/[\s  ]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  else s = s.replace(/,/g, '');
  return parseFloat(s);
}

function verify(reply, order, today, opts) {
  opts = opts || {};
  const idx = buildIndex(order, today);
  const failed = [];
  const evidence = [];
  let total = 0;
  const ok = (fact, field, value) => { total += 1; evidence.push({ fact, odoo_field: field, value }); };
  const ko = (fact, reason) => { total += 1; failed.push({ fact, reason }); };

  let raw = String(reply || '');
  if (!raw.trim()) {
    return { ok: false, checks: { passed: 0, total: 1, failed: [{ fact: '(réponse vide)', reason: 'empty' }] }, evidence: [] };
  }

  // 0. Contrôles structurels : ni coordonnées, ni promesse
  const emails = raw.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [];
  // les numéros de suivi et liens connus ne sont pas des téléphones
  let contactScan = raw;
  idx.tracking.concat(idx.urls).forEach((t) => { contactScan = contactScan.split(t.value).join(' '); });
  const phones = contactScan.match(PHONE_RE) || [];
  if (emails.length || phones.length) ko([...emails, ...phones].join(', '), 'contact_info_forbidden');
  else ok('aucun téléphone ni e-mail', 'règle', 'respectée');

  const n0 = norm(raw);
  const promise = n0.match(/\b(rembours\w*|geste commercial|gratuit\w*|offert\w*|je (vous )?(promets|garantis)|nous (vous )?(garantissons|nous engageons)|garanti\w*|technicien (va|viendra|passera)|intervention (sur place|a domicile|programmee)|we guarantee|free of charge|refund\w*)\b/);
  if (promise) ko(promise[0], 'promise_forbidden');
  else ok('aucune promesse ni engagement', 'règle', 'respectée');

  // 1. Liens
  const urls = [];
  raw = stripSpans(raw, /https?:\/\/[^\s<>"')\]]+/g, urls);
  urls.forEach((u) => {
    const clean = u.replace(/[.,;:!?]+$/, '');
    const hit = idx.urls.find((x) => x.value === clean);
    if (hit) ok(`lien ${clean}`, hit.field, hit.value);
    else if (opts.allowedUrls && opts.allowedUrls.includes(clean)) ok(`lien ${clean}`, 'carte de suivi', clean);
    else ko(clean, 'url_not_in_odoo');
  });
  // les e-mails et téléphones ont déjà été jugés : on les retire pour la suite
  raw = stripSpans(raw, /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi);
  phones.forEach((p) => { raw = raw.split(p).join(' '.repeat(p.length)); });

  // 2. Montants (avant les dates : « 836,05 € » n'est pas une date)
  const amountRe = /(?:€|eur\b|euros?\b|\$|usd\b)\s?(\d{1,3}(?:[\s  .,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)|(\d{1,3}(?:[\s  .,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s?(€|eur\b|euros?\b|\$|usd\b|dollars?\b)/gi;
  raw = raw.replace(amountRe, (m, a1, a2, cur) => {
    const value = parseAmount(a1 || a2);
    const sym = norm(cur || m);
    const currency = /\$|usd|dollar/.test(sym) ? 'USD' : 'EUR';
    const hit = idx.amounts.find((x) => Math.abs(x.value - value) < 0.011);
    if (hit && (!idx.currency || idx.currency === currency)) ok(`montant ${m.trim()}`, hit.field, hit.value);
    else ko(m.trim(), 'amount_not_in_odoo');
    return ' '.repeat(m.length);
  });

  // 3. Numéros de commande
  raw = raw.replace(/\bS\d{5}\b/gi, (m) => {
    const hit = idx.orderRefs.find((x) => x.value === m.toUpperCase());
    if (hit) ok(`commande ${m}`, hit.field, hit.value);
    else ko(m, 'order_ref_mismatch');
    return ' '.repeat(m.length);
  });

  // 4. Dates
  const matchDate = (label, d, mo, y) => {
    if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return false; // pas une date
    const hits = idx.dates.filter((x) => x.d === d && x.mo === mo && (y === null || x.y === y || x.y % 100 === y));
    if (!hits.length) { ko(label, 'date_not_in_odoo'); return true; }
    const hit = hits[0];
    if (hit.kind === 'estimate' && today && hit.iso < today) { ko(label, 'estimated_date_passed'); return true; }
    ok(`date ${label}`, hit.field, hit.iso);
    return true;
  };
  // 4a. ISO
  raw = raw.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => (matchDate(m, +d, +mo, +y) ? ' '.repeat(m.length) : m));
  // 4b. JJ/MM(/AAAA) ou JJ-MM-AAAA ou JJ.MM.AAAA
  raw = raw.replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b|\b(\d{1,2})[.-](\d{1,2})[.-](\d{2,4})\b/g,
    (m, d1, mo1, y1, d2, mo2, y2) => {
      const d = +(d1 || d2); const mo = +(mo1 || mo2); const yy = y1 || y2;
      return matchDate(m, d, mo, yy ? +yy : null) ? ' '.repeat(m.length) : m;
    });
  // 4c. textuelles FR / EN (sur texte normalisé, mêmes longueurs grâce à NFD retiré caractère par caractère)
  let n = norm(raw);
  const textual = new RegExp(`\\b(1er|\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_ALT})\\.?(?:\\s+(\\d{4}))?\\b|\\b(${MONTH_ALT})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'g');
  n = n.replace(textual, (m, d1, mon1, y1, mon2, d2, y2) => {
    const d = d1 ? (d1 === '1er' ? 1 : +d1) : +d2;
    const mo = MONTHS[mon1 || mon2];
    matchDate(m.trim(), d, mo, (y1 || y2) ? +(y1 || y2) : null);
    return ' '.repeat(m.length);
  });
  // 4d. mois seul (« en décembre ») : imprécis, interdit
  const monthOnly = n.match(new RegExp(`\\b(en|in|courant|fin|debut|mi)[- ](${MONTH_ALT})\\b`));
  if (monthOnly) ko(monthOnly[0], 'vague_date_forbidden');

  // 5. Dates relatives et jours de la semaine : jamais traçables
  const relative = n.match(/\b(aujourd'hui|demain|apres-demain|hier|ce soir|ce matin|cette semaine|semaine prochaine|d'ici (demain|ce soir|la fin|peu|quelques)|sous \d+ ?(h|heures?|jours?)|dans (les )?(\d+|un|une|deux|trois|quatre|cinq|quelques|prochains?) (jours?|heures?|semaines?)|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|today|tomorrow|yesterday|tonight|this week|next week|within \d+|in \d+ (days?|hours?|weeks?)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|bientot|tres vite|rapidement|soon|shortly)\b/);
  if (relative) ko(relative[0], 'relative_date_forbidden');

  // 6. Heures
  n = n.replace(/\b([01]?\d|2[0-3])(?:\s?h(?:\s?([0-5]\d))?\b|:([0-5]\d)\b)/g, (m, h, mi1, mi2) => {
    const mi = mi1 !== undefined ? mi1 : mi2;
    const hit = idx.times.find((t) => t.h === +h && (mi === undefined || t.mi === +mi));
    if (hit) ok(`heure ${m.trim()}`, hit.field, `${pad(hit.h)}:${pad(hit.mi)}`);
    else ko(m.trim(), 'time_not_in_odoo');
    return ' '.repeat(m.length);
  });

  // 7. Numéros de suivi et autres identifiants (8+ caractères avec au moins un chiffre)
  const rawUpper = raw.toUpperCase();
  const idRe = /\b(?=[A-Z0-9/]*\d)[A-Z0-9][A-Z0-9/]{7,39}\b/g;
  let m;
  while ((m = idRe.exec(rawUpper)) !== null) {
    const token = m[0];
    if (idx.freeTokens.has(token)) continue;
    const hit = idx.tracking.find((x) => x.value.toUpperCase().replace(/\s/g, '') === token);
    if (hit) ok(`numéro ${token}`, hit.field, hit.value);
    else ko(token, 'identifier_not_in_odoo');
  }

  // 8. Transporteurs cités
  for (const c of KNOWN_CARRIERS) {
    if (new RegExp(`\\b${c}\\b`).test(n)) {
      const hit = idx.carriers.find((x) => norm(x.value).includes(c));
      if (hit) ok(`transporteur ${c}`, hit.field, hit.value);
      else ko(c, 'carrier_not_in_odoo');
    }
  }

  // 9. États affirmés (négations et futur traités d'abord)
  const ships = idx.shipments;
  const o = idx.order;
  const claim = (label, cond, fieldDesc, value) => {
    if (cond) ok(label, fieldDesc, value);
    else ko(label, 'state_not_in_odoo');
  };
  const anyShip = (st) => ships.some((s) => s.shipment_state === st);
  const states = ships.map((s) => s.shipment_state).join(', ');
  // futur (« sera livrée le … ») : c'est la date qui est vérifiée, pas l'état
  n = n.replace(/\b(sera|seront|devrait etre|devraient etre|doit etre|doivent etre|pourra etre|prevue? pour etre|will be|should be|is expected to be)\s+(\w+\s+){0,2}?(livre|expedie|delivered|shipped|remis)\w*/g, (x) => ' '.repeat(x.length));
  // négations
  n = n.replace(/\b(n'a pas|n'ont pas|n'est pas|ne sont pas|pas encore|not yet|has not been|hasn't been|have not been|is not|isn't)\s+(encore\s+|ete\s+|been\s+){0,2}(expedie|shipped|livre|delivered|envoye|sent)\w*/g, (x) => {
    if (/livre|delivered/.test(x)) claim(`non livré (« ${x.trim()} »)`, ships.some((s) => !s.delivered_at) || !ships.length, FIELD.delivered_at, 'vide');
    else claim(`non expédié (« ${x.trim()} »)`, ships.some((s) => s.shipment_state !== 'shipped') || !ships.length, FIELD.shipment_state, states || 'aucune livraison');
    return ' '.repeat(x.length);
  });
  n = n.replace(/\brien n'a (donc |encore |pour l'instant )?(ete )?(expedie|livre|envoye)\w*/g, (x) => {
    claim(`rien d'expédié (« ${x.trim()} »)`, !ships.some((s) => s.shipment_state === 'shipped'), FIELD.shipment_state, states || 'aucune livraison');
    return ' '.repeat(x.length);
  });
  n = n.replace(/\b(non confirmee?|(pas|jamais) (encore )?(ete )?confirmee?|not (yet )?(been )?confirmed)\b/g, (x) => {
    claim('commande non confirmée', o && ['quotation', 'quotation_sent'].includes(o.order_state), FIELD.order_state, o && o.order_state);
    return ' '.repeat(x.length);
  });
  n = n.replace(/\b(pas de retard|aucun retard|sans retard|no delay|not delayed)\b/g, (x) => {
    claim('pas de retard', ships.length && ships.filter((s) => s.shipment_state !== 'cancelled').every((s) => s.delay_status === 'on_time'), FIELD.delay_status, ships.map((s) => s.delay_status).join(', '));
    return ' '.repeat(x.length);
  });
  if (/\b(a ete livre|ont ete livre|est livre|sont livre|a bien ete livre|deja livre|livree? le|livrees? le|a ete remise?|delivered|remise? au destinataire)\w*/.test(n)) {
    const s = ships.find((x) => x.delivered_at);
    claim('livré', !!s, s ? `${s.path}.delivered_at -> ${FIELD.delivered_at}` : FIELD.delivered_at, s && s.delivered_at);
  }
  n = n.replace(/\b(prete? (a etre |pour l'|a )?(expedi|partir)\w*|ready to ship)\b/g, (x) => {
    claim('prêt à expédier', anyShip('ready_to_ship'), FIELD.shipment_state, states);
    return ' '.repeat(x.length);
  });
  n = n.replace(/\b(en (cours de )?preparation|en cours de traitement|being prepared|preparing)\b/g, (x) => {
    claim('en préparation', anyShip('preparing') || anyShip('ready_to_ship'), FIELD.shipment_state, states);
    return ' '.repeat(x.length);
  });
  if (/\b(expedie\w*|a ete envoye\w*|en transit|en cours d'acheminement|en cours de livraison|en route|pris en charge par|remis au transporteur|shipped|on its way|in transit|out for delivery)\b/.test(n)) {
    claim('expédié', anyShip('shipped'), FIELD.shipment_state, states);
  }
  if (/\bconfirmee?s?\b|\bconfirmed\b/.test(n)) {
    claim('commande confirmée', o && o.order_state === 'confirmed', FIELD.order_state, o && o.order_state);
  }
  if (/\b(devis|quotation)\b/.test(n)) {
    claim('devis', o && ['quotation', 'quotation_sent'].includes(o.order_state), FIELD.order_state, o && o.order_state);
  }
  if (/\b(annulee?s?|cancell?ed)\b/.test(n)) {
    claim('annulée', o && o.order_state === 'cancelled', FIELD.order_state, o && o.order_state);
  }
  if (/\b(retard\w*|delayed|delay)\b/.test(n)) {
    const s = ships.find((x) => x.delay_status === 'delayed');
    claim('en retard', !!s, s ? `${s.path}.delay_status -> ${FIELD.delay_status}` : FIELD.delay_status, s && s.delay_status);
  }
  if (/\b(dans les temps|dans les delais|a l'heure|on time|on schedule)\b/.test(n)) {
    claim('dans les temps', ships.length && ships.filter((s) => s.shipment_state !== 'cancelled').every((s) => s.delay_status === 'on_time'), FIELD.delay_status, ships.map((s) => s.delay_status).join(', '));
  }
  if (/\b(point relais|pickup point|parcel shop|relais)\b/.test(n)) {
    const s = idx.pickupPoints[0];
    claim('point relais', !!s, s ? s.field : FIELD.pickup_point, s && s.value);
  }
  if (/\b(partiel\w*|en plusieurs (colis|envois|fois|livraisons)|reliquat|deux colis|2 colis|separately|partial\w*)\b/.test(n)) {
    claim('livraison partielle', ships.filter((s) => s.shipment_state !== 'cancelled').length >= 2 || (o && o.delivery_status === 'partial'), FIELD.shipment_state, states);
  }

  // 10. Causes de retard : liste fermée
  const REASONS = {
    carrier_incident: /\b(incident (chez|du|au niveau du|cote) (le )?transporteur|carrier incident)\b/,
    supplier_stockout: /\b(rupture|fournisseur|out of stock|supplier)\b/,
    weather: /\b(meteo|intemperies?|neige|tempete|verglas|weather|storm)\b/,
    customs: /\b(douanes?|customs)\b/,
    other: /\b(imprevu logistique|logistics issue)\b/,
  };
  for (const [code, re] of Object.entries(REASONS)) {
    if (re.test(n)) {
      const s = ships.find((x) => x.delay_reason === code);
      claim(`cause du retard (${code})`, !!s, s ? `${s.path}.delay_reason -> ${FIELD.delay_reason}` : FIELD.delay_reason, s && s.delay_reason);
    }
  }
  const invented = n.match(/\b(greve|strike|accident|inondation|flood|panne de (camion|vehicule)|perdu|egare|lost|stolen|vole|erreur d'adress\w*|covid|penurie)\b/);
  if (invented) ko(invented[0], 'cause_not_in_odoo');

  // 11. Lieux (plateforme, hub, centre de tri...) : doivent reprendre la dernière position Odoo
  if (/\b(plateforme|hub|centre de tri|entrepot|depot|agence|warehouse|sorting (center|centre)|facility)\b/.test(n)) {
    const hit = idx.lastLocations.find((l) => norm(reply).includes(norm(l.value)));
    if (hit) ok(`position « ${hit.value} »`, hit.field, hit.value);
    else ko('lieu cité', 'location_not_in_odoo');
  }

  // 12. Faits déclarés par le modèle (contrôle supplémentaire, jamais suffisant seul)
  (opts.declaredFacts || []).forEach((f) => {
    const v = norm(f && f.value).trim();
    if (!v) return;
    const pool = norm(JSON.stringify(order || {}));
    // le modèle écrit souvent ses dates au format client (JJ/MM/AAAA) : même contrôle, la date doit être dans Odoo
    const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    const dp = dateParts(v) || (fr && { y: +fr[3], mo: +fr[2], d: +fr[1] });
    const asDate = dp && idx.dates.find((x) => x.iso === `${dp.y}-${pad(dp.mo)}-${pad(dp.d)}`);
    if (pool.includes(v) || asDate) ok(`fait déclaré « ${f.value} »`, f.field || 'déclaré par le modèle', f.value);
    else ko(`fait déclaré « ${f.value} »`, 'declared_fact_untraceable');
  });

  return { ok: failed.length === 0, checks: { passed: total - failed.length, total, failed }, evidence };
}

function checksLabel(result) {
  const c = result.checks;
  return `${c.passed} sur ${c.total} ${result.ok ? 'OK' : 'NON VÉRIFIÉS'}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { verify, buildIndex, checksLabel, FIELD, norm };
}
