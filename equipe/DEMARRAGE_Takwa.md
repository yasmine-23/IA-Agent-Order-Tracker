# Démarrage de Takwa (R4 : IA et vérificateur)

**Branche** : `feature/ai-agent` · **Paquet** : `4_Takwa_R4_ia.zip`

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

Firas crée d'abord le dépôt avec le socle (environ 15 min, `GIT_GUIDE.md` section 2). Pendant ce temps, installez les outils de la section 0.

```bash
cd ~
git clone https://github.com/yasmine-23/IA-Agent-Order-Tracker.git
cd IA-Agent-Order-Tracker
git switch feature/ai-agent
# copier VOTRE paquet sur votre branche (assemblage, GIT_GUIDE.md section 2 bis)
unzip ~/Téléchargements/4_Takwa_R4_ia.zip -d /tmp/paquet
cp -r /tmp/paquet/4_Takwa_R4_ia/bullman-support-agent/. .
git add -A && git commit -m "R4: import du paquet Takwa" && git push
```

Quand Firas a fusionné les 5 branches : `git pull origin main`. Vous avez alors **le projet complet**.

## 2. Lancer VOS tests (sans réseau ni quota, dès aujourd'hui)

Dans le projet complet (après l'assemblage) :

```bash
node --test tests/js/verifier.test.js tests/js/agent.test.js
```

Ces tests utilisent les commandes réelles d'Odoo (`fixtures/orders/`) et des réponses de modèle enregistrées (`fixtures/llm_outputs/`). Ils ne consomment **aucun** quota Groq.

## 3. À faire EN PREMIER (aujourd'hui)

1. Créez votre clé Groq : https://console.groq.com → API Keys (sans carte bancaire).
2. Dans **Settings → Data Controls**, activez **Zero Data Retention**.
3. Donnez la clé à Yasmine **à l'oral ou en la tapant vous-même** dans n8n : Credential `Groq API (bearer)`, Name `Authorization`, Value `Bearer gsk_…`.
4. Lisez `prompts/system_v1.md`, puis `n8n/code/lib/verifier.js`, fonction `verify()`. C'est le cœur du projet : il faut pouvoir l'expliquer au jury.
5. Lancez les tests ci-dessus : tout doit être vert.

## 4. Premier vrai appel au modèle (quand le chat de test marche, fin J1 ou J2)

Dans `.env` : `USE_MODEL=true`, puis `docker compose up -d n8n`. Dans le chat de test : `Où est ma commande S00001 ? camille.martin@example.com`.

- Réponse avec « N sur N OK » : le modèle fonctionne.
- « Un conseiller vérifie votre demande » : le vérificateur a bloqué la réponse. Regardez dans n8n → Executions → nœud « Vérifier » le champ `checks.failed`. Corrigez **d'abord le prompt**.
- « Je ne peux pas consulter votre commande » : Groq a refusé l'appel. Regardez le nœud « Lire réponse principale ». En cas d'erreur 400, retirez le paramètre en cause (`include_reasoning` ou `reasoning_effort`) dans `n8n/code/lib/agent.js`, puis `make workflows` et `make import`.

Copiez chaque vraie sortie (champ `content` du modèle) dans `fixtures/llm_outputs/S0000X_<cas>.json` et ajoutez un test.

**Quota : au plus 10 vrais appels par jour.** Le reste du temps, travaillez avec `USE_MODEL=false` ou avec les tests.

## 5. Si ça bloque

- Une bonne réponse est bloquée : ajoutez la phrase en test dans `verifier.test.js`, puis corrigez la regex du vérificateur.
- Erreur 429 : quota atteint. Le repli sur `gpt-oss-20b` prend le relais ; attendez le lendemain pour d'autres essais.

Votre binôme : **Sara**. Votre suite : `2_LISEZ-MOI_MISSION.md`.
