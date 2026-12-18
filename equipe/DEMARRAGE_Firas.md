# Démarrage de Firas (R5 : gérant, qualité, livrables + socle)

**Branche** : `feature/manager-review` · **Paquet** : `5_Firas_R5_gerant_et_socle.zip`

**Ordre de démarrage de l'équipe** :
1. Firas crée le dépôt ;
2. Fatiha lance Odoo et crée la clé ;
3. Yasmine branche les canaux et n8n ;
4. Sara et Takwa travaillent en parallèle dès J0, avec leurs tests hors ligne.

## 0. Installer les outils (une seule fois, environ 30 min)

| Outil | Windows | macOS | Linux |
|---|---|---|---|
| Git | [Git for Windows](https://git-scm.com/download/win) (fournit **Git Bash**) | `xcode-select --install` | `sudo apt install git` |
| WSL (Ubuntu), pour `make` et Docker | PowerShell **administrateur** : `wsl --install`, puis redémarrer | — | — |
| Docker | [Docker Desktop](https://www.docker.com/products/docker-desktop/) avec l'option « Use WSL 2 » cochée | Docker Desktop | `sudo apt install docker.io docker-compose-v2` |
| Node.js 22 | dans WSL : `curl -fsSL https://deb.nodesource.com/setup_22.x \| sudo -E bash - && sudo apt install -y nodejs` | `brew install node@22` | comme pour WSL |
| Python 3.11 ou plus, `make` | dans WSL : `sudo apt install -y python3 make` | `brew install python make` | `sudo apt install python3 make` |
| gitleaks | dans WSL : télécharger la version Linux sur [la page des versions](https://github.com/gitleaks/gitleaks/releases) | `brew install gitleaks` | comme pour WSL |

**Sous Windows, tapez toutes les commandes de ce fichier dans le terminal Ubuntu (WSL)**, et clonez le projet dans `~/` (pas dans `C:\`).

Vérification : `git --version && docker --version && node --version && python3 --version && make --version` doit afficher 5 versions, sans erreur.

## 1. Récupérer le projet

Vous partez du zip : voir la section 2 ci-dessous.

## 2. Vous commencez AVANT tout le monde : créer le dépôt

Suivez `GIT_GUIDE.md`, sections 2 et 2 bis (dans `00_socle/`) :
1. sur GitHub, créez le dépôt `IA-Agent-Order-Tracker` (public, vide) ;
2. poussez le **socle** sur `main`, créez les 5 branches et invitez l'équipe ;
3. une fois que chacun a poussé son paquet, fusionnez **dans l'ordre** : feature/odoo-infra, feature/guardrails, feature/channels, feature/ai-agent, feature/manager-review ;
4. activez la protection de `main` ;
5. créez les 5 tickets : `bash scripts/create_tickets.sh` (voir le fichier `3_TICKET.md` de chaque paquet).

## 3. Lancer (après l'assemblage)

```bash
git switch feature/manager-review && git pull origin main
node --test tests/js/*.test.js                  # 185 tests : l'assemblage est réussi
make up                                          # si ce n'est pas déjà fait
ODOO_TEST_KEY=<clé ro_ de Fatiha> make test-sim  # 20 scénarios de bout en bout (taper la clé, ne pas l'enregistrer)
make scan                                        # aucun secret
```

## 4. À faire EN PREMIER (aujourd'hui)

1. Créez le dépôt et faites l'assemblage (ci-dessus).
2. **Avec le Marketing** : chronométrage « avant » sur 20 demandes (`docs/STEP0_PROTOCOLE_CHRONO.md`). Il ne demande pas l'agent.
3. Créez le bot Telegram **gérant** (@BotFather). Envoyez-lui `/start`, puis ouvrez **en navigation privée** `https://api.telegram.org/bot<JETON>/getUpdates`. Notez `chat.id` et `from.id` dans `.env` (`TELEGRAM_MANAGER_CHAT_ID` et `TELEGRAM_MANAGER_USER_ID`). **Aucune capture de cette page.**
4. Avec Yasmine, créez le Credential `Telegram bot gérant`.

## 5. Vérifier que la boucle gérant marche (J3)

1. Sur Telegram client : `Où est S00002 ? lucas.bernard@example.com`, puis le bouton **Non**, puis une raison. Vous recevez le cas **#E1** avec un BROUILLON IA et 3 boutons.
2. Cliquez **❌ Refuser** : le client ne reçoit **rien**, et vous recevez « Rien n'a été envoyé ».
3. Répondez à ce message avec votre propre texte : le client le reçoit.
4. Notez les ID d'exécution n8n dans `docs/TEST_LOG.md` (H1, H2).

## 6. Si ça bloque

- `test-sim` échoue partout : Odoo n'est pas joignable (`curl localhost:8069/web/login`) ou la clé est fausse.
- Le gérant ne reçoit rien : `TELEGRAM_MANAGER_CHAT_ID` est vide, ou le workflow 2 n'est pas actif.
- La CI est rouge sur « workflows à jour » : quelqu'un a oublié `make workflows`. Lancez-le et commitez `n8n/workflows/`.

Votre binôme : **Yasmine**. Votre suite : `2_LISEZ-MOI_MISSION.md`.
