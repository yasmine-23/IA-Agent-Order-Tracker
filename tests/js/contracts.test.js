// Vérifie que les fixtures réelles d'Odoo respectent le contrat OrderLookup (champs requis + énumérations)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const schema = require('../../contracts/order_lookup.schema.json');

const dir = path.join(__dirname, '../../fixtures/orders');
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  test(`contrat OrderLookup : ${f}`, () => {
    const o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    schema.required.forEach((k) => assert.ok(k in o, `champ manquant ${k}`));
    assert.ok(schema.properties.order_state.enum.includes(o.order_state));
    assert.doesNotMatch(JSON.stringify(o), /@/, 'aucun e-mail dans le contrat');
    const shipSchema = schema.properties.shipments.items;
    o.shipments.forEach((s) => {
      shipSchema.required.forEach((k) => assert.ok(k in s, `shipment : champ manquant ${k}`));
      assert.ok(shipSchema.properties.shipment_state.enum.includes(s.shipment_state));
      assert.ok(shipSchema.properties.delay_status.enum.includes(s.delay_status));
      if (s.eta_passed) assert.equal(s.eta, null, 'date dépassée jamais transmise');
    });
  });
}
