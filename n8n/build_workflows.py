#!/usr/bin/env python3
"""Génère les workflows n8n (JSON importables) à partir du code versionné.

    python3 n8n/build_workflows.py                       # -> n8n/workflows/*.json
    python3 n8n/build_workflows.py --credentials creds.json --out /tmp/wf
        # même chose, en reliant les nœuds aux Credentials existants
        # (creds.json = sortie de « n8n export:credentials --all », voir Makefile)

Chaque nœud Code reçoit, collées en tête, les bibliothèques de n8n/code/lib
déclarées par sa ligne « // @libs ... » (et les prompts si « // @prompts »).
Ne modifiez jamais le code dans l'éditeur n8n : modifiez les fichiers puis relancez.

Propriétaires : R2 (socle + wf_main_inbound), R5 (wf_manager_decision),
R3 (wf_housekeeping).
"""
import argparse
import json
import re
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB = ROOT / "n8n" / "code" / "lib"
NODES = ROOT / "n8n" / "code" / "nodes"
PROMPTS_DIR = ROOT / "prompts"
NS = uuid.UUID("6f1c2a52-6a3e-4e55-9a8e-2b5d0b0c1e00")
LIB_ORDER = ["hash", "settings", "messages", "guard", "lookup", "verifier", "templates", "agent", "channels", "manager"]

# Noms des Credentials à créer dans n8n (voir docs/SETUP_CANAUX.md)
CRED = {
    "postgres": ("postgres", "Postgres agent"),
    "odoo": ("httpHeaderAuth", "Odoo API (bearer)"),
    "groq": ("httpHeaderAuth", "Groq API (bearer)"),
    "whatsapp": ("httpHeaderAuth", "WhatsApp Cloud API (bearer)"),
    "tg_client": ("telegramApi", "Telegram bot client"),
    "tg_manager": ("telegramApi", "Telegram bot gérant"),
}


# Charte du chat de test, alignée sur bullmanequipment.com : noir, or sable, blanc cassé
CHAT_CSS = """:root {
  --chat--color-primary: #CDB574;
  --chat--color-primary-shade-50: #B89F5E;
  --chat--color-primary-shade-100: #A38A4B;
  --chat--color-secondary: #CDB574;
  --chat--color-secondary-shade-50: #B89F5E;
  --chat--color-white: #FFFFFF;
  --chat--color-light: #F5F3EE;
  --chat--color-light-shade-50: #E9E5DC;
  --chat--color-light-shade-100: #D9D3C6;
  --chat--color-medium: #D2D4D9;
  --chat--color-dark: #141517;
  --chat--color-disabled: #8A8C92;
  --chat--color-typing: #404040;
  --chat--border-radius: 6px;
  --chat--header--background: #141517;
  --chat--header--color: #F5F3EE;
  --chat--header--border-bottom: 3px solid #CDB574;
  --chat--message--bot--background: #FFFFFF;
  --chat--message--bot--color: #141517;
  --chat--message--user--background: #141517;
  --chat--message--user--color: #F5F3EE;
  --chat--toggle--background: #141517;
  --chat--toggle--hover--background: #282D30;
  --chat--toggle--active--background: #282D30;
  --chat--toggle--color: #CDB574;
}
.chat-heading h1 { text-transform: uppercase; letter-spacing: 0.04em; }
.chat-layout { background: #F5F3EE; }
"""


def nid(*parts):
    return str(uuid.uuid5(NS, "/".join(parts)))


def build_code(snippet_name):
    src = (NODES / f"{snippet_name}.js").read_text(encoding="utf-8")
    libs = []
    m = re.search(r"^// @libs (.+)$", src, re.M)
    if m:
        libs = [x.strip() for x in m.group(1).split(",") if x.strip()]
        unknown = set(libs) - set(LIB_ORDER)
        if unknown:
            raise SystemExit(f"{snippet_name}: bibliothèque inconnue {unknown}")
    parts = [f"// AUTO-GÉNÉRÉ par n8n/build_workflows.py depuis n8n/code/nodes/{snippet_name}.js\n"
             "// Ne pas modifier ici : modifier le dépôt puis relancer « make workflows ».\n"]
    if "// @prompts" in src:
        prompts = {
            "system": (PROMPTS_DIR / "system_v1.md").read_text(encoding="utf-8"),
            "draft": (PROMPTS_DIR / "draft_unhappy_v1.md").read_text(encoding="utf-8"),
        }
        parts.append("const PROMPTS = " + json.dumps(prompts, ensure_ascii=False) + ";\n")
    for lib in LIB_ORDER:
        if lib in libs:
            parts.append(f"// ----- lib/{lib}.js -----\n" + (LIB / f"{lib}.js").read_text(encoding="utf-8"))
    parts.append("// ----- corps du nœud -----\n" + src)
    return "\n".join(parts)


class Workflow:
    def __init__(self, wf_id, name):
        self.id, self.name = wf_id, name
        self.nodes, self.connections = [], {}

    def add(self, name, type_, version, params, pos, **extra):
        node = {"id": nid(self.id, name), "name": name, "type": type_, "typeVersion": version,
                "position": [pos[0] * 240, pos[1] * 180], "parameters": params}
        node.update(extra)
        self.nodes.append(node)
        return name

    def code(self, name, snippet, pos):
        return self.add(name, "n8n-nodes-base.code", 2, {"jsCode": build_code(snippet)}, pos)

    def if_(self, name, expr, pos):
        params = {
            "conditions": {
                "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
                "conditions": [{
                    "id": nid(self.id, name, "cond"),
                    "leftValue": "={{ " + expr + " }}",
                    "rightValue": "",
                    "operator": {"type": "boolean", "operation": "true", "singleValue": True},
                }],
                "combinator": "and",
            },
            "options": {},
        }
        return self.add(name, "n8n-nodes-base.if", 2.2, params, pos)

    def pg(self, name, query, pos):
        return self.add(name, "n8n-nodes-base.postgres", 2.6,
                        {"operation": "executeQuery", "query": query, "options": {}}, pos,
                        credentials=cred("postgres"))

    def http(self, name, url, body_expr, cred_key, pos, headers=None, timeout=30000):
        params = {
            "method": "POST", "url": url,
            "authentication": "genericCredentialType", "genericAuthType": "httpHeaderAuth",
            "sendHeaders": bool(headers),
            "headerParameters": {"parameters": [{"name": k, "value": v} for k, v in (headers or {}).items()]},
            "sendBody": True, "specifyBody": "json", "jsonBody": body_expr,
            "options": {"timeout": timeout,
                        "response": {"response": {"fullResponse": True, "neverError": True, "responseFormat": "text"}}},
        }
        if not headers:
            del params["headerParameters"]
        return self.add(name, "n8n-nodes-base.httpRequest", 4.2, params, pos,
                        credentials=cred(cred_key), onError="continueRegularOutput")

    def tg_send(self, name, cred_key, chat_expr, text_expr, pos, buttons=None):
        params = {"resource": "message", "operation": "sendMessage", "chatId": chat_expr, "text": text_expr,
                  "additionalFields": {"appendAttribution": False}}
        if buttons:
            params["replyMarkup"] = "inlineKeyboard"
            params["inlineKeyboard"] = {"rows": [{"row": {"buttons": [
                {"text": label, "additionalFields": {"callback_data": data}} for label, data in buttons]}}]}
        return self.add(name, "n8n-nodes-base.telegram", 1.2, params, pos,
                        credentials=cred(cred_key), onError="continueRegularOutput")

    def link(self, src, dst, branch=0):
        outs = self.connections.setdefault(src, {"main": []})["main"]
        while len(outs) <= branch:
            outs.append([])
        outs[branch].append({"node": dst, "type": "main", "index": 0})

    def chain(self, *names):
        for a, b in zip(names, names[1:]):
            self.link(a, b)

    def to_json(self):
        names = {n["name"] for n in self.nodes}
        for src, c in self.connections.items():
            assert src in names, f"connexion depuis un nœud inconnu : {src}"
            for branch in c["main"]:
                for t in branch:
                    assert t["node"] in names, f"connexion vers un nœud inconnu : {t['node']}"
        return {
            "id": self.id, "name": self.name, "active": False,
            "nodes": self.nodes, "connections": self.connections, "pinData": {},
            "settings": {"executionOrder": "v1", "saveDataSuccessExecution": "all", "saveDataErrorExecution": "all",
                         "saveManualExecutions": True, "timezone": "Europe/Paris", "callerPolicy": "workflowsFromSameOwner"},
            "tags": [], "meta": {"generatedBy": "n8n/build_workflows.py"},
        }


CRED_IDS = {}


def cred(key):
    type_, name = CRED[key]
    return {type_: {"id": CRED_IDS.get(name, f"REMPLACER-{key}"), "name": name}}


SQL = "=SELECT agent.{fn}(convert_from(decode('{{{{ {expr} }}}}', 'base64'), 'UTF8')::jsonb) AS result;"


# =====================================================================
#  wf_main_inbound (R2) : canaux -> garde-fous -> Odoo -> IA -> vérif -> cas -> envoi
# =====================================================================
def build_main():
    w = Workflow("bullmanMainInbnd", "Bullman SAV — 1. Messages clients")

    # --- Vérification du webhook WhatsApp par Meta ---
    w.add("WhatsApp — vérification (GET)", "n8n-nodes-base.webhook", 2,
          {"httpMethod": "GET", "path": "whatsapp", "responseMode": "responseNode", "options": {}}, (0, 0),
          webhookId=nid("webhook", "wa-get"))
    w.code("Contrôle du jeton", "main_wa_verify_token", (1, 0))
    w.if_("Jeton valide ?", "$json.ok === true", (2, 0))
    w.add("Répondre au défi", "n8n-nodes-base.respondToWebhook", 1.1,
          {"respondWith": "text", "responseBody": "={{ $json.challenge }}", "options": {"responseCode": 200}}, (3, -0.5))
    w.add("Refuser (403)", "n8n-nodes-base.respondToWebhook", 1.1,
          {"respondWith": "text", "responseBody": "forbidden", "options": {"responseCode": 403}}, (3, 0.5))
    w.chain("WhatsApp — vérification (GET)", "Contrôle du jeton", "Jeton valide ?")
    w.link("Jeton valide ?", "Répondre au défi", 0)
    w.link("Jeton valide ?", "Refuser (403)", 1)

    # --- 3 canaux d'entrée ---
    w.add("WhatsApp — messages (POST)", "n8n-nodes-base.webhook", 2,
          {"httpMethod": "POST", "path": "whatsapp", "responseMode": "onReceived", "options": {"rawBody": True}}, (0, 2),
          webhookId=nid("webhook", "wa-post"))
    w.add("Telegram — client", "n8n-nodes-base.telegramTrigger", 1.2,
          {"updates": ["message", "callback_query"], "additionalFields": {}}, (0, 3),
          webhookId=nid("webhook", "tg-client"), credentials=cred("tg_client"))
    w.add("Chat de test (jury)", "@n8n/n8n-nodes-langchain.chatTrigger", 1.1,
          {"public": True, "mode": "hostedChat",
           "initialMessages": "Bonjour ! Je suis l'assistant service client Bullman.\n"
                              "Indiquez votre numéro de commande et votre e-mail : je vous donne son suivi en quelques secondes.\n"
                              "Essayez : « Où est ma commande S00001 ? camille.martin@example.com »",
           "options": {"title": "BULLMAN — Service client",
                       "subtitle": "Le suivi de votre commande, 24 h/24. Des réponses précises, issues directement de nos systèmes.",
                       "inputPlaceholder": "Votre message…", "responseMode": "lastNode",
                       "customCss": CHAT_CSS}},
          (0, 4), webhookId=nid("webhook", "chat"))
    w.code("Normaliser WhatsApp", "main_norm_whatsapp", (1, 2))
    w.code("Normaliser Telegram", "main_norm_telegram", (1, 3))
    w.code("Normaliser chat", "main_norm_chat", (1, 4))
    w.code("Réglages & contexte", "main_settings_context", (2, 3))
    w.chain("WhatsApp — messages (POST)", "Normaliser WhatsApp", "Réglages & contexte")
    w.chain("Telegram — client", "Normaliser Telegram", "Réglages & contexte")
    w.chain("Chat de test (jury)", "Normaliser chat", "Réglages & contexte")

    # --- Limiteur + garde-fous ---
    w.pg("DB — début de tour", SQL.format(fn="begin_turn", expr="$json.db_arg"), (3, 3))
    w.code("Garde-fous", "main_guard", (4, 3))
    w.chain("Réglages & contexte", "DB — début de tour", "Garde-fous")

    # --- Recherche Odoo (lecture seule, double facteur, 1 appel max) ---
    w.if_("Recherche Odoo ?", "!!$json.need_lookup", (5, 3))
    w.http("Odoo — lecture commande", "={{ $json.odoo.url }}", "={{ JSON.stringify($json.odoo.body) }}", "odoo", (6, 2),
           headers={"X-Odoo-Database": "={{ $json.odoo.database }}"}, timeout=15000)
    w.code("Après Odoo", "main_after_odoo", (7, 2))
    w.pg("DB — échecs de recherche", SQL.format(fn="record_lookup", expr="$json.db_arg"), (8, 2))
    w.code("Après verrou", "main_after_lock", (9, 2))
    w.link("Garde-fous", "Recherche Odoo ?")
    w.link("Recherche Odoo ?", "Odoo — lecture commande", 0)
    w.chain("Odoo — lecture commande", "Après Odoo", "DB — échecs de recherche", "Après verrou")

    # --- Agent IA + repli + vérificateur ---
    w.if_("Réponse IA ?", "!!$json.need_agent", (10, 3))
    w.link("Recherche Odoo ?", "Réponse IA ?", 1)
    w.link("Après verrou", "Réponse IA ?")
    w.code("Préparer agent", "main_prepare_agent", (11, 2))
    w.if_("Appel modèle ?", "!!$json.call_llm", (12, 2))
    groq_body = "={{ JSON.stringify($json.llm_request) }}"
    w.http("Groq — modèle principal", "={{ $json.llm_url }}", groq_body, "groq", (13, 1.5))
    w.code("Lire réponse principale", "main_read_primary", (14, 1.5))
    w.if_("Repli ?", "!!$json.need_fallback", (15, 1.5))
    w.http("Groq — repli", "={{ $json.llm_url }}", groq_body, "groq", (16, 1))
    w.code("Lire réponse repli", "main_read_fallback", (17, 1))
    w.code("Vérifier", "main_verify", (18, 1.5))
    w.link("Réponse IA ?", "Préparer agent", 0)
    w.chain("Préparer agent", "Appel modèle ?")
    w.link("Appel modèle ?", "Groq — modèle principal", 0)
    w.chain("Groq — modèle principal", "Lire réponse principale", "Repli ?")
    w.link("Repli ?", "Groq — repli", 0)
    w.chain("Groq — repli", "Lire réponse repli", "Vérifier")
    w.link("Repli ?", "Vérifier", 1)

    # --- Brouillon pour le gérant (client mécontent) ---
    w.if_("Brouillon gérant ?", "!!$json.need_draft && $json.settings.use_model", (19, 3))
    w.link("Réponse IA ?", "Brouillon gérant ?", 1)
    w.link("Appel modèle ?", "Brouillon gérant ?", 1)
    w.link("Vérifier", "Brouillon gérant ?")
    w.code("Préparer brouillon", "main_prepare_draft", (20, 2))
    w.http("Groq — brouillon", "={{ $json.llm_url }}", groq_body, "groq", (21, 2))
    w.code("Lire brouillon", "main_read_draft", (22, 2))
    w.link("Brouillon gérant ?", "Préparer brouillon", 0)
    w.chain("Préparer brouillon", "Groq — brouillon", "Lire brouillon")

    # --- Cas pour le gérant (Telegram) ---
    w.if_("Créer un cas ?", "!!$json.case", (23, 3))
    w.link("Brouillon gérant ?", "Créer un cas ?", 1)
    w.link("Lire brouillon", "Créer un cas ?")
    w.code("Préparer cas", "main_prepare_case", (24, 2))
    w.pg("DB — créer cas", SQL.format(fn="create_case", expr="$json.db_arg"), (25, 2))
    w.code("Message gérant", "main_case_message", (26, 2))
    w.if_("Gérant configuré ?", "!!$json.has_manager", (27, 2))
    w.if_("Boutons brouillon ?", "$json.manager_buttons === 'draft'", (28, 1.5))
    w.if_("Boutons clore ?", "$json.manager_buttons === 'close'", (29, 2))
    chat = "={{ $json.settings.telegram_chat_id }}"
    text = "={{ $json.manager_text }}"
    w.tg_send("Gérant — cas avec brouillon", "tg_manager", chat, text, (30, 1), buttons=[
        ("✅ Envoyer le brouillon", "=OK:{{ $json.case_id }}"),
        ("✏️ Écrire ma réponse", "=EDIT:{{ $json.case_id }}"),
        ("❌ Refuser", "=NO:{{ $json.case_id }}")])
    w.tg_send("Gérant — cas à traiter", "tg_manager", chat, text, (30, 2), buttons=[("✅ Clore sans réponse", "=CLOSE:{{ $json.case_id }}")])
    w.tg_send("Gérant — information", "tg_manager", chat, text, (30, 3))
    w.code("Après cas", "main_after_case", (31, 2))
    w.link("Créer un cas ?", "Préparer cas", 0)
    w.chain("Préparer cas", "DB — créer cas", "Message gérant", "Gérant configuré ?")
    w.link("Gérant configuré ?", "Boutons brouillon ?", 0)
    w.link("Gérant configuré ?", "Après cas", 1)
    w.link("Boutons brouillon ?", "Gérant — cas avec brouillon", 0)
    w.link("Boutons brouillon ?", "Boutons clore ?", 1)
    w.link("Boutons clore ?", "Gérant — cas à traiter", 0)
    w.link("Boutons clore ?", "Gérant — information", 1)
    for n in ("Gérant — cas avec brouillon", "Gérant — cas à traiter", "Gérant — information"):
        w.link(n, "Après cas")

    # --- Envoi au client (par code uniquement) ---
    w.if_("Répondre au client ?",
          "!!($json.reply_key || $json.client_reply || ($json.db && $json.db.outbox && $json.db.outbox.length))", (32, 3))
    w.link("Créer un cas ?", "Répondre au client ?", 1)
    w.link("Après cas", "Répondre au client ?")
    w.code("Préparer envoi", "main_prepare_send", (33, 2))
    w.if_("Canal WhatsApp ?", "$json.msg.channel === 'whatsapp'", (34, 2))
    w.http("WhatsApp — envoyer", "={{ $json.wa_request.url }}", "={{ JSON.stringify($json.wa_request.body) }}", "whatsapp", (35, 1))
    w.if_("Canal Telegram ?", "$json.msg.channel === 'telegram_client'", (35, 2.5))
    w.if_("Boutons satisfaction ?", "!!$json.send.ask_satisfaction", (36, 2))
    w.tg_send("Telegram — réponse + Oui/Non", "tg_client", "={{ $json.msg.reply_to }}", "={{ $json.send.text }}", (37, 1.5),
              buttons=[("Oui", "SAT_YES"), ("Non", "SAT_NO")])
    w.tg_send("Telegram — réponse", "tg_client", "={{ $json.msg.reply_to }}", "={{ $json.send.text }}", (37, 2.5))
    w.code("Préparer fin de tour", "main_end_turn", (38, 3))
    w.pg("DB — fin de tour", SQL.format(fn="end_turn", expr="$json.db_arg"), (39, 3))
    w.code("Réponse (chat)", "main_chat_response", (40, 3))
    w.link("Répondre au client ?", "Préparer envoi", 0)
    w.link("Répondre au client ?", "Préparer fin de tour", 1)
    w.chain("Préparer envoi", "Canal WhatsApp ?")
    w.link("Canal WhatsApp ?", "WhatsApp — envoyer", 0)
    w.link("Canal WhatsApp ?", "Canal Telegram ?", 1)
    w.link("WhatsApp — envoyer", "Préparer fin de tour")
    w.link("Canal Telegram ?", "Boutons satisfaction ?", 0)
    w.link("Canal Telegram ?", "Préparer fin de tour", 1)
    w.link("Boutons satisfaction ?", "Telegram — réponse + Oui/Non", 0)
    w.link("Boutons satisfaction ?", "Telegram — réponse", 1)
    w.link("Telegram — réponse + Oui/Non", "Préparer fin de tour")
    w.link("Telegram — réponse", "Préparer fin de tour")
    w.chain("Préparer fin de tour", "DB — fin de tour", "Réponse (chat)")
    return w


# =====================================================================
#  wf_manager_decision (R5) : SEUL chemin vers l'envoi d'un brouillon
# =====================================================================
def build_manager():
    w = Workflow("bullmanMgrDecisn", "Bullman SAV — 2. Décisions du gérant (Telegram)")
    w.add("Telegram — gérant", "n8n-nodes-base.telegramTrigger", 1.2,
          {"updates": ["message", "callback_query"], "additionalFields": {}}, (0, 1),
          webhookId=nid("webhook", "tg-manager"), credentials=cred("tg_manager"))
    w.code("Filtrer & interpréter", "mgr_parse", (1, 1))
    w.if_("Bouton cliqué ?", "!!$json.parsed.callback_query_id", (2, 1))
    w.add("Accuser réception du bouton", "n8n-nodes-base.telegram", 1.2,
          {"resource": "callback", "operation": "answerQuery",
           "queryId": "={{ $json.parsed.callback_query_id }}", "additionalFields": {}}, (3, 0.5),
          credentials=cred("tg_manager"), onError="continueRegularOutput")
    w.pg("DB — lire cas", SQL.format(fn="get_case", expr="$('Filtrer & interpréter').first().json.db_arg"), (4, 1))
    w.code("Décider", "mgr_decide", (5, 1))
    w.if_("Envoyer au client ?", "!!$json.deliver && $json.deliver.channel !== 'n8n_chat'", (6, 1))
    w.if_("Canal WhatsApp ?", "$json.deliver.channel === 'whatsapp'", (7, 0.5))
    w.http("WhatsApp — envoyer (gérant)", "={{ $json.deliver.wa_request.url }}",
           "={{ JSON.stringify($json.deliver.wa_request.body) }}", "whatsapp", (8, 0))
    w.tg_send("Telegram — envoyer au client", "tg_client", "={{ $json.deliver.reply_to }}", "={{ $json.deliver.text }}", (8, 1))
    w.code("Après envoi", "mgr_after_send", (9, 1))
    w.pg("DB — mettre à jour cas", SQL.format(fn="update_case", expr="$json.db_arg"), (10, 1))
    w.code("Retour au gérant", "mgr_feedback", (11, 1))
    w.tg_send("Telegram — retour au gérant", "tg_manager", "={{ $json.chat_id }}", "={{ $json.text }}", (12, 1))
    w.chain("Telegram — gérant", "Filtrer & interpréter", "Bouton cliqué ?")
    w.link("Bouton cliqué ?", "Accuser réception du bouton", 0)
    w.link("Bouton cliqué ?", "DB — lire cas", 1)
    w.chain("Accuser réception du bouton", "DB — lire cas", "Décider", "Envoyer au client ?")
    w.link("Envoyer au client ?", "Canal WhatsApp ?", 0)
    w.link("Envoyer au client ?", "Après envoi", 1)
    w.link("Canal WhatsApp ?", "WhatsApp — envoyer (gérant)", 0)
    w.link("Canal WhatsApp ?", "Telegram — envoyer au client", 1)
    w.link("WhatsApp — envoyer (gérant)", "Après envoi")
    w.link("Telegram — envoyer au client", "Après envoi")
    w.chain("Après envoi", "DB — mettre à jour cas", "Retour au gérant", "Telegram — retour au gérant")
    return w


# =====================================================================
#  wf_housekeeping (R3 purge / R5 rappels)
# =====================================================================
def build_housekeeping():
    w = Workflow("bullmanHousekeep", "Bullman SAV — 3. Purge et rappels (toutes les heures)")
    w.add("Toutes les heures", "n8n-nodes-base.scheduleTrigger", 1.2,
          {"rule": {"interval": [{"field": "hours", "hoursInterval": 1}]}}, (0, 0))
    w.pg("DB — purge (rétention)", "SELECT agent.purge() AS result;", (1, 0))
    w.pg("DB — cas en attente", "SELECT agent.due_reminders('{\"after_minutes\": 120}'::jsonb) AS result;", (2, 0))
    w.code("Messages de rappel", "hk_reminders", (3, 0))
    w.tg_send("Telegram — rappel au gérant", "tg_manager", "={{ $json.chat_id }}", "={{ $json.text }}", (4, 0))
    w.chain("Toutes les heures", "DB — purge (rétention)", "DB — cas en attente", "Messages de rappel", "Telegram — rappel au gérant")
    return w


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "n8n" / "workflows"))
    ap.add_argument("--credentials", help="export JSON des credentials n8n (pour relier les ID)")
    args = ap.parse_args()
    if args.credentials:
        for c in json.loads(Path(args.credentials).read_text(encoding="utf-8")):
            CRED_IDS[c["name"]] = c["id"]
        missing = sorted({name for _, name in CRED.values()} - set(CRED_IDS))
        if missing:
            print("⚠️  Credentials absents dans n8n (à créer) :", ", ".join(missing))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for fname, builder in (("wf_main_inbound.json", build_main), ("wf_manager_decision.json", build_manager),
                           ("wf_housekeeping.json", build_housekeeping)):
        wf = builder().to_json()
        (out / fname).write_text(json.dumps(wf, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{fname} : {len(wf['nodes'])} nœuds")


if __name__ == "__main__":
    main()
