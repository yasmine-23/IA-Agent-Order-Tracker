# Storyboard vidéo (3 min maximum)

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
