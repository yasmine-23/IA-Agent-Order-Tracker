# Propriétaire : R1
# Champs absents d'Odoo standard, nécessaires pour répondre à « Où est ma commande ? ».
# Odoo sait qu'un colis a QUITTÉ l'entrepôt (picking « done ») mais pas où il est,
# s'il est en retard, pourquoi, ni s'il a été remis au client.
from odoo import fields, models

DELAY_STATUS = [
    ("on_time", "Dans les temps"),
    ("delayed", "En retard"),
    ("unknown", "Inconnu"),
]

# Liste FERMÉE : l'agent ne peut que reformuler un code, jamais inventer une cause.
DELAY_REASONS = [
    ("carrier_incident", "Incident chez le transporteur"),
    ("supplier_stockout", "Rupture chez le fournisseur"),
    ("weather", "Conditions météo"),
    ("customs", "Contrôle en douane"),
    ("other", "Autre imprévu logistique"),
]


class StockPicking(models.Model):
    _inherit = "stock.picking"

    bullman_expected_delivery_date = fields.Date(
        string="Livraison estimée (client)",
        help="Date de livraison estimée communiquée au client. "
             "Si elle est dépassée, l'agent ne l'affiche plus.",
        copy=False,
    )
    bullman_delivered_at = fields.Datetime(
        string="Remis au client le",
        help="Date de remise effective au client (preuve de livraison du transporteur).",
        copy=False,
    )
    bullman_delay_status = fields.Selection(
        DELAY_STATUS, string="Statut de délai", default="unknown", copy=False,
    )
    bullman_delay_reason = fields.Selection(
        DELAY_REASONS, string="Cause du retard", copy=False,
    )
    bullman_last_location = fields.Char(
        string="Dernière position connue", copy=False,
        help="Ex. « Plateforme de Lyon ». Saisie manuelle ou future intégration transporteur.",
    )
    bullman_last_location_at = fields.Datetime(string="Position relevée le", copy=False)
    bullman_pickup_point = fields.Char(
        string="Point relais", copy=False,
        help="Nom et ville du point relais uniquement (pas d'adresse complète, pas de téléphone).",
    )
    bullman_tracking_url = fields.Char(
        string="Lien de suivi", copy=False,
        help="Lien https de suivi transporteur. Prioritaire sur le lien calculé du transporteur.",
    )
