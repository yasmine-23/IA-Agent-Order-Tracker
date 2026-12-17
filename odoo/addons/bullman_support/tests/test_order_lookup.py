# Propriétaire : R1
# Lancer : make odoo-test   (odoo -d bullman_test -i bullman_support --test-tags /bullman_support --stop-after-init)
from datetime import date, timedelta

from odoo.exceptions import AccessError
from odoo.tests import TransactionCase, tagged


@tagged("post_install", "-at_install")
class TestOrderLookup(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.partner = cls.env["res.partner"].create({"name": "Test Client", "email": "Test.Client@Example.com"})
        cls.other = cls.env["res.partner"].create({"name": "Autre", "email": "autre@example.com"})
        product = cls.env["product.product"].create({"name": "Produit test", "type": "consu", "is_storable": True})
        cls.order = cls.env["sale.order"].create({
            "name": "S90001",
            "partner_id": cls.partner.id,
            "order_line": [(0, 0, {"product_id": product.id, "product_uom_qty": 1})],
        })
        cls.order.action_confirm()
        cls.api_user = cls.env["res.users"].create({
            "name": "API test", "login": "api.test@example.com",
            "group_ids": [(6, 0, [cls.env.ref("base.group_portal").id,
                                  cls.env.ref("bullman_support.group_support_api").id])],
        })
        cls.plain_user = cls.env["res.users"].create({
            "name": "Portail sans groupe", "login": "plain@example.com",
            "group_ids": [(6, 0, [cls.env.ref("base.group_portal").id])],
        })

    def lookup(self, name, email, user=None):
        return self.env["sale.order"].with_user(user or self.api_user).bullman_order_lookup(name, email)

    def test_good_pair_returns_contract(self):
        res = self.lookup("S90001", "test.client@example.com")
        self.assertEqual(res["order_ref"], "S90001")
        self.assertEqual(res["order_state"], "confirmed")
        self.assertEqual(res["customer_first_name"], "Test")
        self.assertNotIn("email", str(res).lower().replace("e-mail", ""))  # aucun e-mail renvoyé

    def test_case_and_spaces_are_normalised(self):
        self.assertTrue(self.lookup("  s90001 ", "  TEST.CLIENT@example.com "))

    def test_wrong_email_and_unknown_order_are_indistinguishable(self):
        self.assertIsNone(self.lookup("S90001", "autre@example.com"))
        self.assertIsNone(self.lookup("S99999", "test.client@example.com"))
        self.assertIsNone(self.lookup("S90001", ""))
        self.assertIsNone(self.lookup("S0001", "test.client@example.com"))
        self.assertIsNone(self.lookup("S90001 OR 1=1", "test.client@example.com"))

    def test_user_without_group_is_refused(self):
        with self.assertRaises(AccessError):
            self.lookup("S90001", "test.client@example.com", user=self.plain_user)

    def test_api_user_cannot_read_orders_directly(self):
        orders = self.env["sale.order"].with_user(self.api_user).search([])
        self.assertFalse(orders, "L'utilisateur technique ne doit voir aucune commande en direct")

    def test_past_eta_is_never_returned(self):
        picking = self.order.picking_ids[:1]
        picking.bullman_expected_delivery_date = date.today() - timedelta(days=2)
        res = self.lookup("S90001", "test.client@example.com")
        self.assertIsNone(res["shipments"][0]["eta"])
        self.assertTrue(res["shipments"][0]["eta_passed"])

    def test_future_eta_is_returned(self):
        picking = self.order.picking_ids[:1]
        future = date.today() + timedelta(days=3)
        picking.bullman_expected_delivery_date = future
        res = self.lookup("S90001", "test.client@example.com")
        self.assertEqual(res["shipments"][0]["eta"], future.isoformat())
