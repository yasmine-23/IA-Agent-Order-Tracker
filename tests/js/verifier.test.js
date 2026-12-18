// Propriétaire : R4 — lancer : node --test tests/js
// Les fixtures viennent de la vraie méthode Odoo (seed lancé le 16/12/2026) :
// la date du jour des tests est donc figée à 2026-12-16.
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../../n8n/code/lib/verifier.js');
const T = require('../../n8n/code/lib/templates.js');

const TODAY = '2026-12-16';
const order = (ref) => require(`../../fixtures/orders/${ref}.json`);
const S1 = order('S00001');
const S2 = order('S00002');
const S9 = order('S00009');

const reasons = (r) => r.checks.failed.map((f) => f.reason);

test('réponse correcte : tous les faits tracés, evidence produite', () => {
  const reply = 'Votre commande S00001 a été expédiée le 14/12/2026 avec Colissimo. Numéro de suivi : 6A24031512345. Livraison estimée le 17/12/2026.';
  const r = V.verify(reply, S1, TODAY);
  assert.equal(r.ok, true, JSON.stringify(r.checks.failed));
  const fields = r.evidence.map((e) => e.odoo_field).join(' | ');
  assert.match(fields, /stock\.picking\.carrier_tracking_ref/);
  assert.match(fields, /stock\.picking\.bullman_expected_delivery_date/);
  assert.match(V.checksLabel(r), /^\d+ sur \d+ OK$/);
});

test('date inventée : bloquée', () => {
  const r = V.verify('Votre commande S00001 sera livrée le 18/12/2026.', S1, TODAY);
  assert.equal(r.ok, false);
  assert.deepEqual(reasons(r), ['date_not_in_odoo']);
});

test('date inventée en toutes lettres : bloquée', () => {
  const r = V.verify('Livraison prévue le 20 décembre.', S1, TODAY);
  assert.deepEqual(reasons(r), ['date_not_in_odoo']);
});

test('date en toutes lettres correcte : acceptée', () => {
  assert.equal(V.verify('Livraison estimée le 17 décembre 2026.', S1, TODAY).ok, true);
  assert.equal(V.verify('Expected delivery on December 17th.', S1, TODAY).ok, true);
});

test('numéro de suivi inventé : bloqué', () => {
  const r = V.verify('Numéro de suivi : 6A24031599999.', S1, TODAY);
  assert.deepEqual(reasons(r), ['identifier_not_in_odoo']);
});

test('numéro de suivi d\'une AUTRE commande : bloqué', () => {
  const r = V.verify('Numéro de suivi : JD014600006451234567.', S1, TODAY);
  assert.equal(r.ok, false);
});

test('date estimée dépassée (S00009) : aucune date ne peut être annoncée', () => {
  const r = V.verify('Votre colis sera livré le 13/12/2026.', S9, TODAY);
  assert.equal(r.ok, false);
  const ok = V.verify('La date de livraison estimée est dépassée : un conseiller vérifie la situation.', S9, TODAY);
  assert.equal(ok.ok, true, JSON.stringify(ok.checks.failed));
});

test('date estimée dépassée : bloquée même si le contrat la contenait par erreur', () => {
  const broken = JSON.parse(JSON.stringify(S1));
  broken.shipments[0].eta = '2026-12-10';
  const r = V.verify('Livraison estimée le 10/12/2026.', broken, TODAY);
  assert.deepEqual(reasons(r), ['estimated_date_passed']);
});

test('date relative ou jour de la semaine : bloqué', () => {
  assert.deepEqual(reasons(V.verify('Votre colis arrive demain.', S1, TODAY)), ['relative_date_forbidden']);
  assert.deepEqual(reasons(V.verify('Livraison jeudi.', S1, TODAY)), ['relative_date_forbidden']);
  assert.deepEqual(reasons(V.verify('Livraison sous 48h.', S1, TODAY)), ['relative_date_forbidden']);
});

test('état faux : bloqué', () => {
  assert.deepEqual(reasons(V.verify('Votre commande S00001 a été livrée.', S1, TODAY)), ['state_not_in_odoo']);
  assert.equal(V.verify('Votre commande est en retard.', S1, TODAY).ok, false);
  assert.equal(V.verify('Votre commande S00001 a été annulée.', S1, TODAY).ok, false);
  assert.equal(V.verify('Votre commande n\'a pas encore été expédiée.', S1, TODAY).ok, false);
});

test('futur et négation ne sont pas pris pour des affirmations d\'état', () => {
  assert.equal(V.verify('Votre colis sera livré le 17/12/2026.', S1, TODAY).ok, true);
  const S6 = order('S00006');
  assert.equal(V.verify('Votre commande n\'a pas encore été expédiée. Expédition prévue le 18/12/2026.', S6, TODAY).ok, true);
});

test('cause du retard : seule celle d\'Odoo est acceptée', () => {
  assert.equal(V.verify('Il a pris du retard en raison d\'un incident chez le transporteur.', S2, TODAY).ok, true);
  assert.equal(V.verify('Il a pris du retard à cause de la météo.', S2, TODAY).ok, false);
  assert.equal(V.verify('Il a pris du retard à cause d\'une grève.', S2, TODAY).ok, false);
});

test('montant : correct accepté, faux bloqué', () => {
  assert.equal(V.verify('Montant total : 836,05 €.', S1, TODAY).ok, true);
  assert.equal(V.verify('Montant total : 836,50 €.', S1, TODAY).ok, false);
});

test('mauvais numéro de commande : bloqué', () => {
  assert.deepEqual(reasons(V.verify('Votre commande S00002 a été expédiée.', S1, TODAY)), ['order_ref_mismatch']);
});

test('téléphone ou e-mail dans la réponse : bloqué', () => {
  assert.ok(reasons(V.verify('Appelez-nous au 06 12 34 56 78.', S1, TODAY)).includes('contact_info_forbidden')); // scan:ok (faux numéro de test)
  assert.ok(reasons(V.verify('Écrivez à sav@example.com.', S1, TODAY)).includes('contact_info_forbidden'));
});

test('promesse (remboursement, intervention) : bloquée', () => {
  assert.ok(reasons(V.verify('Nous allons vous rembourser.', S1, TODAY)).includes('promise_forbidden'));
});

test('lien inventé : bloqué ; lien Odoo : accepté', () => {
  assert.equal(V.verify('Suivi : https://tracking.example.com/6A24031512345', S1, TODAY).ok, true);
  assert.equal(V.verify('Suivi : https://evil.example.net/x', S1, TODAY).ok, false);
});

test('lieu : seule la dernière position Odoo est acceptée', () => {
  assert.equal(V.verify('Dernière position connue : Plateforme de Lyon.', S1, TODAY).ok, true);
  assert.equal(V.verify('Votre colis est au centre de tri de Marseille.', S1, TODAY).ok, false);
});

test('heure : seule une heure présente dans Odoo est acceptée', () => {
  assert.equal(V.verify('Position relevée le 15/12/2026 à 07h40.', S1, TODAY).ok, true);
  assert.equal(V.verify('Position relevée le 15/12/2026 à 09h15.', S1, TODAY).ok, false);
});

test('faits déclarés par le modèle mais absents d\'Odoo : bloqués', () => {
  const r = V.verify('Votre commande est confirmée.', S1, TODAY, { declaredFacts: [{ type: 'date', value: '2026-12-25' }] });
  assert.equal(r.ok, false);
});

test('réponse vide : bloquée', () => {
  assert.equal(V.verify('   ', S1, TODAY).ok, false);
});

test('tous les gabarits passent le vérificateur sur les 9 commandes non annulées', () => {
  for (const ref of ['S00001', 'S00002', 'S00003', 'S00004', 'S00006', 'S00007', 'S00008', 'S00009', 'S00010']) {
    const o = order(ref);
    const r = V.verify(T.templateReply(o), o, TODAY);
    assert.equal(r.ok, true, `${ref} : ${JSON.stringify(r.checks.failed)}`);
  }
  assert.equal(T.templateReply(order('S00005')), null, 'commande annulée : jamais de réponse automatique');
});

test('fait déclaré au format JJ/MM/AAAA : accepté si la date est dans Odoo, refusé sinon', () => {
  const o = JSON.parse(JSON.stringify(require('../../fixtures/orders/S00008.json')));
  const d = o.shipments[0].delivered_at.slice(0, 10).split('-').reverse().join('/');
  const reply = `Votre commande S00008 a bien été livrée le ${d}.`;
  const ok = V.verify(reply, o, '2026-12-31', { declaredFacts: [{ type: 'date', value: d, field: 'shipments[0].delivered_at' }] });
  assert.equal(ok.ok, true);
  const ko = V.verify(reply, o, '2026-12-31', { declaredFacts: [{ type: 'date', value: '01/01/2027', field: 'shipments[0].eta' }] });
  assert.equal(ko.ok, false);
});
