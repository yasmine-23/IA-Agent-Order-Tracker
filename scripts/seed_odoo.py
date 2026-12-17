# Propriétaire : R1
# Données 100 % FICTIVES pour la démo Bullman Equipment.
# Se lance DANS le shell Odoo (la variable `env` est fournie par Odoo) :
#
#   make seed
#   # équivaut à :
#   docker compose exec -T odoo /entrypoint.sh odoo shell -d bullman --no-http < scripts/seed_odoo.py
#
# Ensuite, clé API lecture seule de l'utilisateur technique :  make api-key
#
# Les dates sont calculées par rapport au jour d'exécution : la démo reste
# cohérente quel que soit le jour où le jury la rejoue.
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

PARIS = ZoneInfo("Europe/Paris")
TODAY = datetime.now(PARIS).date()
ORDER_NAMES = [f"S{n:05d}" for n in range(1, 11)]
API_LOGIN = "api.support@example.com"


def day(offset):
    return TODAY + timedelta(days=offset)


def at(offset, hour=10, minute=0):
    """Datetime UTC naïf (format de stockage Odoo) pour J+offset à hh:mm, heure de Paris."""
    local = datetime.combine(day(offset), time(hour, minute), tzinfo=PARIS)
    return local.astimezone(timezone.utc).replace(tzinfo=None)


def log(msg):
    print(f"[seed] {msg}")


SaleOrder = env["sale.order"]  # noqa: F821  (env est injecté par le shell Odoo)
if SaleOrder.search_count([("name", "in", ORDER_NAMES)]):
    raise SystemExit(
        "[seed] Des commandes S00001..S00010 existent déjà. "
        "Base non vierge : recréer la base (make reset) avant de relancer le seed."
    )

company = env.company  # noqa: F821
company.name = "Bullman Equipment (DEMO)"
eur = env.ref("base.EUR")  # noqa: F821
if not eur.active:
    eur.active = True
try:
    if company.currency_id != eur:
        company.currency_id = eur
    # la liste de prix par défaut fixe la devise des commandes
    env["product.pricelist"].search([]).write({"currency_id": eur.id})  # noqa: F821
except Exception as exc:  # pas bloquant pour la démo
    log(f"Devise non modifiée ({exc}). Les montants resteront dans {company.currency_id.name}.")

warehouse = env["stock.warehouse"].search([("company_id", "=", company.id)], limit=1)  # noqa: F821
stock_location = warehouse.lot_stock_id

# ---------- Produits ----------
Product = env["product.product"]  # noqa: F821


def make_product(name, ref, price, qty_on_hand):
    product = Product.create({
        "name": name, "default_code": ref, "list_price": price,
        "type": "consu", "is_storable": True, "sale_ok": True,
    })
    if qty_on_hand:
        env["stock.quant"]._update_available_quantity(product, stock_location, qty_on_hand)  # noqa: F821
    return product


compressor = make_product("Compresseur d'air 100 L", "BE-CMP100", 649.0, 50)
washer = make_product("Nettoyeur haute pression HP-200", "BE-HP200", 389.0, 50)
generator = make_product("Groupe électrogène 3 kW", "BE-GE3K", 1190.0, 50)
drill = make_product("Perceuse à colonne PC-16", "BE-PC16", 559.0, 50)
pallet = make_product("Transpalette manuel 2,5 t", "BE-TP25", 329.0, 50)
filters = make_product("Lot de 3 filtres pour compresseur", "BE-FLT3", 39.0, 200)
backorder_item = make_product("Kit d'outillage pneumatique 12 pièces", "BE-KIT12", 149.0, 0)

# ---------- Transporteurs (liens de suivi FICTIFS) ----------
shipping_product = env["product.product"].create({  # noqa: F821
    "name": "Frais de livraison", "type": "service", "list_price": 0.0, "sale_ok": False,
})


def make_carrier(name):
    return env["delivery.carrier"].create({  # noqa: F821
        "name": name,
        "delivery_type": "fixed",
        "fixed_price": 0.0,
        "product_id": shipping_product.id,
        "integration_level": "rate",  # n'écrase pas le numéro de suivi à la validation
        "tracking_url": "https://tracking.example.com/<shipmenttrackingnumber>",
    })


colissimo = make_carrier("Colissimo")
dhl = make_carrier("DHL Express")
mondial = make_carrier("Mondial Relay")
geodis = make_carrier("Geodis")

# ---------- Clients fictifs (@example.com uniquement) ----------
Partner = env["res.partner"]  # noqa: F821
people = [
    ("Camille Martin", "camille.martin@example.com"),
    ("Lucas Bernard", "lucas.bernard@example.com"),
    ("Léa Dubois", "lea.dubois@example.com"),
    ("Hugo Thomas", "hugo.thomas@example.com"),
    ("Chloé Robert", "chloe.robert@example.com"),
    ("Nathan Richard", "nathan.richard@example.com"),
    ("Manon Petit", "manon.petit@example.com"),
    ("Louis Durand", "louis.durand@example.com"),
    ("Emma Leroy", "emma.leroy@example.com"),
    ("Jules Moreau", "jules.moreau@example.com"),
]
customers = [Partner.create({"name": n, "email": e, "is_company": False}) for n, e in people]


def make_order(name, customer, lines, ordered_days_ago, commitment=None, confirm=True):
    order = SaleOrder.create({
        "name": name,
        "partner_id": customer.id,
        "date_order": at(-ordered_days_ago, 9),
        "commitment_date": at(commitment, 18) if commitment is not None else False,
        "order_line": [(0, 0, {"product_id": p.id, "product_uom_qty": q}) for p, q in lines],
    })
    if confirm:
        order.action_confirm()
        # action_confirm remet date_order à maintenant : on restaure la date fictive
        order.date_order = at(-ordered_days_ago, 9)
    return order


def outgoing(order):
    return order.picking_ids.filtered(lambda p: p.picking_type_code == "outgoing").sorted("id")


def ship(picking, days_ago, carrier, tracking, only_products=None):
    """Valide la livraison (sortie d'entrepôt) à J-days_ago avec transporteur et suivi."""
    picking.action_assign()
    for move in picking.move_ids:
        if only_products is None or move.product_id in only_products:
            move.quantity = move.product_uom_qty
            move.picked = True
        else:
            move.quantity = 0
            move.picked = False
    # sans le contexte cancel_backorder, Odoo crée un reliquat pour le non-livré
    picking._action_done()
    picking.write({
        "date_done": at(-days_ago, 15),
        "carrier_id": carrier.id,
        "carrier_tracking_ref": tracking,
    })
    return picking


# S00001 : expédiée, dans les temps, suivi + dernière position
o1 = make_order("S00001", customers[0], [(compressor, 1), (filters, 2)], 5, commitment=1)
p1 = ship(outgoing(o1)[0], 2, colissimo, "6A24031512345")
p1.write({
    "bullman_expected_delivery_date": day(1), "bullman_delay_status": "on_time",
    "bullman_last_location": "Plateforme de Lyon", "bullman_last_location_at": at(-1, 7, 40),
})

# S00002 : expédiée, EN RETARD (incident transporteur), nouvelle date estimée
o2 = make_order("S00002", customers[1], [(generator, 1)], 9, commitment=-1)
p2 = ship(outgoing(o2)[0], 6, dhl, "JD014600006451234567")
p2.write({
    "bullman_expected_delivery_date": day(3), "bullman_delay_status": "delayed",
    "bullman_delay_reason": "carrier_incident",
    "bullman_last_location": "Hub de Roissy", "bullman_last_location_at": at(-1, 22, 10),
})

# S00003 : expédiée, disponible en POINT RELAIS
o3 = make_order("S00003", customers[2], [(washer, 1)], 7)
p3 = ship(outgoing(o3)[0], 4, mondial, "MR40912345")
p3.write({
    "bullman_pickup_point": "Relais Tabac de la Gare, Nantes", "bullman_delay_status": "on_time",
    "bullman_last_location": "Point relais", "bullman_last_location_at": at(-1, 11, 5),
})

# S00004 : DEVIS non confirmé
make_order("S00004", customers[3], [(drill, 1)], 3, confirm=False)

# S00005 : commande ANNULÉE
o5 = make_order("S00005", customers[4], [(pallet, 2)], 12)
o5._action_cancel()

# S00006 : confirmée, prête à expédier, SANS numéro de suivi
o6 = make_order("S00006", customers[5], [(drill, 1)], 2, commitment=6)
p6 = outgoing(o6)[0]
p6.action_assign()
p6.write({"scheduled_date": at(2, 9), "bullman_expected_delivery_date": day(5),
          "bullman_delay_status": "on_time"})

# S00007 : livraison PARTIELLE (un colis parti, un reliquat en attente de stock)
o7 = make_order("S00007", customers[6], [(compressor, 1), (backorder_item, 1)], 6)
p7 = ship(outgoing(o7)[0], 3, geodis, "GEO7700123456", only_products=compressor)
p7.write({"bullman_expected_delivery_date": day(1), "bullman_delay_status": "on_time"})
backorders = outgoing(o7) - p7
backorders.write({"scheduled_date": at(7, 9), "bullman_delay_status": "unknown"})

# S00008 : LIVRÉE
o8 = make_order("S00008", customers[7], [(pallet, 1)], 15)
p8 = ship(outgoing(o8)[0], 12, colissimo, "6A24031599887")
p8.write({"bullman_delivered_at": at(-9, 11, 30), "bullman_delay_status": "on_time"})

# S00009 : expédiée, date estimée DÉPASSÉE, situation inconnue
o9 = make_order("S00009", customers[8], [(washer, 1), (filters, 1)], 14, commitment=-3)
p9 = ship(outgoing(o9)[0], 10, dhl, "JD014600006459876543")
p9.write({"bullman_expected_delivery_date": day(-3), "bullman_delay_status": "unknown"})

# S00010 : livrée il y a 4 mois (sert au scénario MAINTENANCE)
o10 = make_order("S00010", customers[9], [(generator, 1)], 125)
p10 = ship(outgoing(o10)[0], 120, geodis, "GEO7700987654")
p10.write({"bullman_delivered_at": at(-117, 14), "bullman_delay_status": "on_time"})

log("10 commandes fictives créées : " + ", ".join(ORDER_NAMES))

# ---------- Utilisateur technique de l'agent (lecture seule) ----------
Users = env["res.users"]  # noqa: F821
api_group = env.ref("bullman_support.group_support_api")  # noqa: F821
api_user = Users.search([("login", "=", API_LOGIN)], limit=1)
if not api_user:
    api_user = Users.create({
        "name": "Agent SAV (API lecture seule)",
        "login": API_LOGIN,
        "email": API_LOGIN,
        # utilisateur PORTAIL : il ne voit ni les commandes ni les clients en direct
        "group_ids": [(6, 0, [env.ref("base.group_portal").id, api_group.id])],  # noqa: F821
    })
log(f"Utilisateur technique : {API_LOGIN} (id {api_user.id})")

log("Clé API : lancer ensuite  make api-key  (script scripts/odoo_api_key.py).")

env.cr.commit()  # noqa: F821
log("Terminé.")
