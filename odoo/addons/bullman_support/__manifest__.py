# Propriétaire : R1
{
    "name": "Bullman Support (agent SAV)",
    "version": "20.0.1.0.0",
    "summary": "Champs de suivi client et lecture sécurisée d'une commande pour l'agent SAV",
    "description": """
Ajoute aux livraisons sortantes les informations qu'Odoo standard ne connaît pas
(retard, cause du retard, dernière position, point relais, livraison effective,
date de livraison estimée) et expose UNE méthode de lecture à double facteur
(numéro de commande + e-mail du client) qui renvoie le contrat de données
« order_lookup » utilisé par l'agent n8n.
""",
    "author": "Équipe HETIC 2026 – Bullman Equipment (projet hackathon)",
    "license": "LGPL-3",
    "category": "Sales",
    "depends": ["sale_management", "sale_stock", "stock_delivery"],
    "data": [
        "security/bullman_support_groups.xml",
        "views/stock_picking_views.xml",
    ],
    "installable": True,
    "application": False,
}
