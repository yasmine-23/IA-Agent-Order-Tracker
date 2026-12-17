# Propriétaire : R1
# Méthode de lecture UNIQUE utilisée par l'agent n8n (API JSON-2 d'Odoo 19+).
#
#   POST /json/2/sale.order/bullman_order_lookup
#   Authorization: bearer <clé API LECTURE SEULE de l'utilisateur technique>
#   X-Odoo-Database: bullman
#   {"name": "S00001", "email": "client@example.com"}
#
# Garanties :
#   - double facteur : numéro de commande ET e-mail du client, ensemble ;
#   - une mauvaise paire et une commande inconnue renvoient la même chose (null) ;
#   - l'e-mail sert à la vérification mais n'est JAMAIS renvoyé ;
#   - la méthode est marquée @api.readonly (curseur en lecture seule) et la clé
#     API « ro_ » impose elle aussi un curseur en lecture seule côté PostgreSQL ;
#   - l'utilisateur technique est un utilisateur PORTAIL (share) sans aucun droit
#     de lecture direct sur les commandes : cette méthode est la seule porte, la
#     clé ne permet ni de lister les commandes ni de lire les e-mails des clients ;
#   - seuls les champs du contrat « order_lookup » sortent (pas d'adresse,
#     pas de téléphone, pas de prix unitaire) ;
#   - une date estimée déjà dépassée n'est jamais transmise (valeur null + drapeau).
import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from odoo import api, models
from odoo.exceptions import AccessError

ORDER_REF_RE = re.compile(r"^S\d{5}$")
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,255}$")
LOCAL_TZ = ZoneInfo("Europe/Paris")

ORDER_STATE_MAP = {
    "draft": "quotation",
    "sent": "quotation_sent",
    "sale": "confirmed",
    "cancel": "cancelled",
}
PICKING_STATE_MAP = {
    "draft": "preparing",
    "waiting": "preparing",
    "confirmed": "preparing",
    "assigned": "ready_to_ship",
    "done": "shipped",
    "cancel": "cancelled",
}


def _local_dt(value):
    """Datetime Odoo (UTC naïf) -> ISO 8601 heure de Paris, à la minute."""
    if not value:
        return None
    aware = value.replace(tzinfo=timezone.utc).astimezone(LOCAL_TZ)
    return aware.replace(second=0, microsecond=0).isoformat()


def _local_date(value):
    if not value:
        return None
    if isinstance(value, datetime):
        return value.replace(tzinfo=timezone.utc).astimezone(LOCAL_TZ).date()
    return value


def _iso(d):
    return d.isoformat() if d else None


class SaleOrder(models.Model):
    _inherit = "sale.order"

    @api.model
    @api.readonly
    def bullman_order_lookup(self, name, email):
        """Renvoie le contrat order_lookup, ou None si la paire est inconnue."""
        user = self.env.user
        if not (user.has_group("bullman_support.group_support_api") or user._is_system()):
            raise AccessError("Réservé à l'utilisateur technique de l'agent SAV.")

        if not isinstance(name, str) or not isinstance(email, str):
            return None
        name = name.strip().upper()
        email = email.strip().lower()
        if not ORDER_REF_RE.match(name) or not EMAIL_RE.match(email):
            return None

        orders = self.sudo().search([("name", "=", name)], limit=2)
        if len(orders) != 1:
            return None
        partners = orders.partner_id | orders.partner_id.commercial_partner_id
        known_emails = {(p.email or "").strip().lower() for p in partners}
        if email not in known_emails:
            return None
        return orders._bullman_contract()

    def _bullman_contract(self, today=None):
        self.ensure_one()
        order = self.sudo()
        now_local = datetime.now(LOCAL_TZ)
        today = today or now_local.date()

        lines = []
        for line in order.order_line:
            if line.display_type or getattr(line, "is_delivery", False):
                continue
            lines.append({
                "product": line.product_id.display_name or line.name,
                "qty_ordered": line.product_uom_qty,
                "qty_delivered": line.qty_delivered,
            })

        shipments = []
        pickings = order.picking_ids.filtered(lambda p: p.picking_type_code == "outgoing").sorted("id")
        for picking in pickings:
            delivered = picking.bullman_delivered_at
            eta = picking.bullman_expected_delivery_date
            eta_passed = bool(eta and eta < today and not delivered)
            planned = None
            planned_passed = False
            if picking.state not in ("done", "cancel") and picking.scheduled_date:
                planned = _local_date(picking.scheduled_date)
                planned_passed = planned < today
            tracking_url = picking.bullman_tracking_url or picking.carrier_tracking_url or None
            if tracking_url and not str(tracking_url).startswith("https://"):
                tracking_url = None
            delay_status = picking.bullman_delay_status or "unknown"
            shipments.append({
                "shipment_ref": picking.name,
                "shipment_state": PICKING_STATE_MAP.get(picking.state, "unknown"),
                "carrier": picking.carrier_id.name or None,
                "tracking_ref": picking.carrier_tracking_ref or None,
                "tracking_url": tracking_url,
                "shipped_at": _local_dt(picking.date_done) if picking.state == "done" else None,
                "planned_ship_date": None if planned_passed else _iso(planned),
                "planned_ship_date_passed": planned_passed,
                "eta": None if eta_passed else _iso(eta),
                "eta_passed": eta_passed,
                "delivered_at": _local_dt(delivered),
                "delay_status": delay_status,
                "delay_reason": picking.bullman_delay_reason if delay_status == "delayed" else None,
                "last_location": picking.bullman_last_location or None,
                "last_location_at": _local_dt(picking.bullman_last_location_at),
                "pickup_point": picking.bullman_pickup_point or None,
            })

        commitment = _local_date(order.commitment_date)
        # « full » côté Odoo = sorti de l'entrepôt, pas remis au client :
        # on ne considère la commande livrée que si chaque colis a une date de remise
        active = [s for s in shipments if s["shipment_state"] != "cancelled"]
        fully_delivered = bool(active) and all(s["delivered_at"] for s in active)
        commitment_passed = bool(commitment and commitment < today and not fully_delivered)
        first_name = (order.partner_id.name or "").strip().split(" ")[0] or None

        return {
            "order_ref": order.name,
            "order_state": ORDER_STATE_MAP.get(order.state, "unknown"),
            "customer_first_name": first_name,
            "order_date": _iso(_local_date(order.date_order)),
            "commitment_date": None if commitment_passed else _iso(commitment),
            "commitment_date_passed": commitment_passed,
            "amount_total": round(order.amount_total, 2),
            "currency": order.currency_id.name,
            "delivery_status": order.delivery_status or None,
            "lines": lines,
            "shipments": shipments,
            "read_at": now_local.replace(microsecond=0).isoformat(),
        }
