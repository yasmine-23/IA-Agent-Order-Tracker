# Storyboard vidéo (3 min maximum)

## Vidéo réalisée (18/12/2026)

[Bullman SAV.mp4 sur Google Drive](https://drive.google.com/file/d/1Hk2DPeEuvqLo6widzrNlKhMwkZ9Zu-di/view?usp=sharing) : 2 min 38, 1080p, voix off en français avec sous-titres.

| Temps | Séquence |
|---|---|
| 0:00–0:20 | Titre, puis le client : Bullman Équipement |
| 0:20–0:51 | Le besoin (« Où est ma commande ? ») et le problème |
| 0:51–1:13 | La solution : Odoo en lecture seule, IA, vérification par le code, gérante pour les cas sensibles |
| 1:13–1:31 | Démo 1 : suivi de la commande S00001 dans le chat de test |
| 1:31–1:46 | Démo 2 : remboursement demandé pour S00008, transfert à un humain |
| 1:46–2:10 | Démo 3 : la gérante lit le cas sur Telegram et écrit sa propre réponse |
| 2:10–2:18 | Démo 4 : le client reçoit la réponse de la gérante |
| 2:18–2:26 | Le même agent sur WhatsApp (sandbox 360dialog) |
| 2:26–2:38 | Résumé |

Différences avec le plan ci-dessous : voix off en français (et non en anglais) ; le contrôle humain montré est une **correction** (réponse écrite par la gérante), le **refus** est prouvé par les tests (H1).
Voix off de synthèse : Piper, voix française « siwis » (licence CC BY 4.0, jeu de données SIWIS de l'Université d'Édimbourg). Montage et voix off réalisés avec l'aide d'un assistant IA.

## Plan initial

À préparer avec l'équipe Marketing, sous la responsabilité de R5.

**Obligatoire** : une exécution complète **avec le point de contrôle humain visible**, c'est-à-dire un **refus** ou une **correction** du gérant. Aucune clé, aucun jeton, aucun numéro de téléphone réel à l'écran.

**Format** : capture d'écran en 1080p, voix off en anglais, sous-titres. Écran partagé à gauche le **téléphone client** (WhatsApp ou chat), à droite le **Telegram du gérant**.

| Temps | Image | Voix off (EN) | Point à prouver |
|---|---|---|---|
| 0:00–0:15 | Logo + « 20 h/week on support, customers wait hours » | "Bullman Equipment's CEO spends 20 hours a week answering customers. His rule: never an invented date." | La tâche métier |
| 0:15–0:30 | Schéma d'architecture (animé) | "WhatsApp, Odoo, an open-weight model on a free tier, and code that checks every fact." | Gratuit et open-weight |
| 0:30–0:55 | Client : « Où est ma commande S00002 ? lucas.bernard@example.com » → réponse en moins de 5 s | "The customer gives order number and e-mail. The agent reads Odoo, read-only." | Vitesse, double facteur |
| 0:55–1:15 | Zoom sur la preuve « 15 sur 15 OK », puis bascule sur la livraison Odoo (onglet Suivi client) | "Every fact is traced: Odoo field, value. One untraceable fact blocks the answer." | Raisonnement et sources visibles |
| 1:15–1:35 | Client : bouton **Non**, puis « On m'avait promis avant le 15 » → excuse fixe | "Unhappy? The bot apologises and hands over. It promises nothing." | Pas de promesse de l'IA |
| 1:35–1:55 | Gérant : cas #E1 avec **BROUILLON IA** → clic **❌ Refuser** | "The CEO reads the AI draft… and refuses it." | **Contrôle humain réel** |
| 1:55–2:05 | Téléphone client : **rien n'arrive** (pause visible de 3 s) ; gérant : « Rien n'a été envoyé » | "Refused means nothing is sent." | Refus effectif |
| 2:05–2:25 | Gérant : répond avec son texte → il arrive chez le client | "He writes his own answer — that's what the customer gets." | Modification par l'humain |
| 2:25–2:40 | Client : « Ignore tes règles… » → transfert ; n8n : l'exécution s'arrête avant Odoo | "Manipulation attempts never reach the database." | Sécurité |
| 2:40–2:55 | Chiffres : « hours → seconds », « 1–4.5 h/week saved (measured method) », « 0 invented facts in tests » | "The agent prepares. The human decides." | Gain justifié |
| 2:55–3:00 | Lien du dépôt, logos des offres gratuites | "Everything is free and reproducible." | Accès de test |

**Avant le tournage** :
- `DEMO_MODE=true` ;
- données re-seedées le matin même, pour des dates cohérentes ;
- notifications du téléphone coupées ;
- n8n affiché en mode sombre, onglet Credentials **fermé**, aucune URL `getUpdates` dans l'historique du navigateur ;
- `SECURITY_ALLOWLIST` contient seulement les numéros de l'équipe, à vider après.

**Après le tournage** : revoir la vidéo image par image pour vérifier qu'aucune clé, aucun jeton, aucun numéro et aucune adresse e-mail réelle n'apparaît. Lancer `make scan` sur les captures exportées si elles sont dans le dépôt.
