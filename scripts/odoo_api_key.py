# Propriétaire : R1
# Génère une clé API LECTURE SEULE (préfixe « ro_ ») pour l'utilisateur technique de l'agent.
# Se lance dans le shell Odoo :   make api-key
# La clé s'affiche UNE seule fois. La coller dans n8n > Credentials > « Odoo API (bearer) »
# (Header Auth : Name = Authorization, Value = bearer <clé>). Jamais dans un fichier,
# un message, un commit ou une capture d'écran.
from datetime import datetime, timedelta

API_LOGIN = "api.support@example.com"
VALIDITY_DAYS = 60

user = env["res.users"].search([("login", "=", API_LOGIN)], limit=1)  # noqa: F821
if not user:
    raise SystemExit(f"[api-key] Utilisateur {API_LOGIN} introuvable : lancer d'abord make seed.")
key = (env["res.users.apikeys"].with_user(user).sudo()  # noqa: F821
       ._generate("rpc", "Agent SAV n8n", datetime.now() + timedelta(days=VALIDITY_DAYS), readonly=True))
env.cr.commit()  # noqa: F821
print("\n" + "=" * 70)
print(f"CLÉ API LECTURE SEULE (affichée une seule fois, valable {VALIDITY_DAYS} jours) :")
print(key)
print("=" * 70 + "\n")
