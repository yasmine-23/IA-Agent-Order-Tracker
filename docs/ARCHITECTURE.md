# Architecture

## Flux détaillé (workflow « 1. Messages clients »)

```mermaid
flowchart TD
    subgraph IN["1 · Réception (R2)"]
        WA[WhatsApp Cloud API Meta<br/>numéro de test] -->|webhook signé HMAC| NG[ngrok<br/>domaine fixe]
        D360[WhatsApp Sandbox 360dialog<br/>sans compte Meta vérifié] -->|secret dans l'adresse du webhook| NG
        NG --> NWA[Normaliser WhatsApp<br/>Meta : vérif. X-Hub-Signature-256<br/>360dialog : vérif. du secret]
        TGC[Telegram bot client] --> NTG[Normaliser Telegram]
        CH[Chat de test n8n<br/>jury] --> NCH[Normaliser chat]
    end
    NWA & NTG & NCH --> SET[Réglages & contexte<br/>variables d'environnement]
    SET --> BT[(DB — début de tour<br/>anti-doublon · limiteur 5/30/1440 min<br/>état · 8 derniers messages)]
    BT --> GF[Garde-fous R3<br/>regex S00000 + e-mail<br/>mots-clés FR/EN]
    GF -->|vocal / image| FIX1[Message fixe : texte uniquement]
    GF -->|injection · sensible · doute| CASE
    GF -->|maintenance| TRI[Triage par questions fixes] --> CASE
    GF -->|numéro ou e-mail manquant| ASK[Demande du champ manquant]
    GF -->|numéro + e-mail| OD[(Odoo 20 JSON-2<br/>bullman_order_lookup<br/>clé ro_ · portail · double facteur)]
    OD -->|null| NF[Réponse neutre<br/>+ compteur d'échecs → verrou au 3e]
    OD -->|annulée| CASE
    OD -->|contrat order_lookup| AG[Agent R4<br/>Groq gpt-oss-120b · T=0 · JSON<br/>aucun outil]
    AG -->|429 / vide| FB[Repli gpt-oss-20b] --> VER
    AG --> VER{Vérificateur par code R4<br/>dates · heures · n° · liens · montants<br/>états · causes · lieux · contacts · promesses}
    AG -.->|USE_MODEL=false| TPL[Gabarits] --> VER
    VER -->|1 fait non traçable| BLK[Message fixe<br/>« un conseiller vérifie »] --> CASE
    VER -->|AUTO_SEND=false| VAL[Cas V : le gérant valide] --> CASE
    VER -->|N sur N OK| SEND[Envoi par code R2<br/>+ Oui / Non]
    SEND -->|Non| WHY[Demande de la raison] -->|raison| SORRY[Excuse fixe] --> DR[Brouillon IA T≈0,3<br/>faits non vérifiables signalés] --> CASE
    CASE[Cas E/H/V → Telegram gérant R5<br/>preuves + boutons]
    SEND & FIX1 & ASK & NF & BLK --> END[(DB — fin de tour<br/>journal SANS texte · mémoire 8 msgs)]
```

### Deux fournisseurs WhatsApp

Le fournisseur est choisi par `WHATSAPP_PROVIDER` dans `.env` :

| | Meta (WhatsApp Cloud API) | Sandbox 360dialog |
|---|---|---|
| Quand | compte Meta Business vérifié | sans compte Meta vérifié (démo) |
| Authenticité du webhook | signature `X-Hub-Signature-256` (HMAC avec l'App secret) | secret long et aléatoire dans l'adresse du webhook (`WHATSAPP_VERIFY_TOKEN`), comparé en temps constant |
| Envoi | `graph.facebook.com`, boutons Oui / Non | `waba-sandbox.360dialog.io`, texte seul (« Répondez Oui ou Non ») |
| Réponse attendue à l'envoi | 200 | 201 |

Code : `verifyWebhookToken`, `verifyWhatsAppSignature` et `buildWhatsAppRequest` dans `n8n/code/lib/channels.js` ; tests : `tests/js/whatsapp_360dialog.test.js`.

## Boucle du gérant (workflow « 2. Décisions du gérant »)

```mermaid
flowchart LR
    T[Telegram — gérant] --> F{chat_id ET from.id<br/>autorisés ?}
    F -->|non| X[Ignoré : rien lu, rien envoyé]
    F -->|oui| P[Interpréter :<br/>bouton OK/EDIT/NO/CLOSE<br/>ou réponse au message du cas]
    P --> DB[(Lire le cas)]
    DB --> D{Décider}
    D -->|OUI| S1[Brouillon envoyé tel quel]
    D -->|texte libre| S2[Texte du gérant envoyé<br/>brouillon abandonné]
    D -->|NON| S3[RIEN n'est envoyé<br/>cas ouvert · réponse demandée]
    D -->|déjà traité| S4[Aucun double envoi]
    S1 & S2 --> C[WhatsApp / Telegram client<br/>chat de test : remis au message suivant]
    S3 & S4 & C --> U[(Mise à jour du cas + journal)] --> R[Retour au gérant]
```

Le workflow « 3. Purge et rappels » purge chaque heure selon la politique de rétention et relance le gérant **une fois** pour tout cas ouvert depuis plus de 2 h. Il n'envoie jamais rien au client.

## Qui décide quoi

| Décision | Code | IA | Humain |
|---|---|---|---|
| Non-texte, abus, doublon | ✅ décide | — | alerté (limiteur) |
| Extraction du numéro de commande et de l'e-mail | ✅ regex | ❌ | — |
| Intention sensible, injection, doute | ✅ transfert | ❌ jamais appelée | ✅ traite le cas |
| Recherche Odoo (combien, laquelle) | ✅ une au plus, double facteur | ❌ aucun outil | — |
| Rédaction d'une réponse de suivi | gabarit en mode dégradé | ✅ rédige | — |
| Véracité de chaque fait | ✅ **vérifie et bloque** | déclare ses sources | reçoit les réponses bloquées |
| Envoi d'une réponse vérifiée | ✅ si `AUTO_SEND=true` | ❌ | ✅ valide tout si `AUTO_SEND=false` |
| Maintenance | questions fixes | ❌ aucun diagnostic | ✅ |
| Remboursement, retour, litige, devis, annulation | message fixe + cas | ❌ | ✅ **seul** |
| Client mécontent | — | brouillon étiqueté | ✅ **OUI / texte / NON** |

## Où vit chaque donnée

| Donnée | Lieu | Durée de conservation |
|---|---|---|
| Commandes, clients (fictifs) | Odoo (PostgreSQL local) | celle de l'entreprise |
| Identifiant client | base `agent`, **haché** (SHA-256 salé) | selon la table |
| 8 derniers messages par client | `agent.conversation_memory` | 7 jours |
| Cas ouverts (dont le numéro pour répondre) | `agent.cases` | 90 jours après clôture |
| Journal d'exécution | `agent.exec_log` : canal, intention, issue, nombre de faits vérifiés, champs de preuve, tokens. **Aucun texte.** | 90 jours |
| Exécutions n8n (contiennent les messages) | base `n8n` | 7 jours (`EXECUTIONS_DATA_MAX_AGE=168`) |
| Prompt envoyé à Groq | Groq (États-Unis) | Zero Data Retention activée |
