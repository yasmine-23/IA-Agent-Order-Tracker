# Mission de Firas : R5, gérant, qualité, livrables + socle commun

**Branche** : `feature/manager-review` · **Binôme de relecture** : Yasmine · **Ordre** : vous créez le dépôt (J0) et faites l'assemblage ; chronométrage avec le Marketing dès J0.

## Vos fichiers (paquet `5_Firas_R5_gerant_et_socle.zip`)
- **`00_socle/`** (premier commit sur `main`) : `README.md`, `TEAM.md`, `GIT_GUIDE.md`, `Makefile`, `.env.example`, `.gitignore`, `LICENSE`, `contracts/`, `equipe/` (les 5 missions), les README de `n8n/code` et `tests`
- **`R5_firas/`** (branche `feature/manager-review`) :
  - `n8n/code/lib/manager.js` et les nœuds `mgr_*`, `main_prepare_case`, `main_case_message`, `main_after_case`, `hk_reminders` ;
  - `tests/integration/` (simulateur et 20 scénarios), `tests/js/channels_manager.test.js`, `tests/TEST_LOG.simulateur.md` ;
  - `scripts/scan_secrets.sh`, `.gitleaks.toml`, `.github/workflows/ci.yml` ;
  - `docs/` : architecture, journal de tests, protocole de chronométrage, validation, les 7 documents Devpost.

## Pour rendre le projet fonctionnel
1. **J0** : créer le dépôt avec le socle, puis faire l'**assemblage** des 5 branches dans l'ordre R1, R3, R2, R4, R5 (`GIT_GUIDE.md`, sections 2 et 2 bis). Ensuite, activer la protection de `main`.
2. **J0, avec le Marketing** : chronométrage « avant » (`docs/STEP0_PROTOCOLE_CHRONO.md`), qui ne demande pas l'agent.
3. Créer le bot Telegram **gérant**, récupérer `TELEGRAM_MANAGER_CHAT_ID` et `TELEGRAM_MANAGER_USER_ID` (`docs/SETUP_CANAUX.md`), puis créer le Credential avec Yasmine.
4. `ODOO_TEST_KEY=<clé de Fatiha, à l'oral> make test-sim` : les 20 scénarios doivent être verts.
5. **Points à valider dans le vrai n8n** :
   - workflow « 2. Décisions du gérant » : H1 (❌ Refuser, **rien n'arrive** chez le client), H2 (réponse avec son propre texte), H3 (double clic), H4 (un autre compte Telegram est ignoré), H5 (brouillon envoyé) ;
   - workflow « 3. Purge et rappels » : H6 (un seul rappel après 2 h).
6. Remplir `docs/TEST_LOG.md` avec les **ID d'exécution n8n réels** de tout le monde.
7. Finaliser en anglais `docs/devpost/*`, avec les tokens de Takwa, le taux d'erreur de Sara et les chronos du Marketing. Remplir les valeurs entre crochets.
8. Vidéo de 3 min au plus (`docs/devpost/VIDEO_STORYBOARD.md`) avec le **refus du gérant visible**. Revoir chaque image pour qu'**aucune clé** n'apparaisse.
9. **Avant de soumettre** :
   - `make scan` vert ;
   - CI GitHub verte (gitleaks sur tout l'historique) ;
   - `SECURITY_ALLOWLIST` vidée ;
   - checklist du `README.md` cochée.

## Critères de fin
- les 4 décisions du gérant sont prouvées par des ID d'exécution ;
- un inconnu est ignoré ;
- la CI est verte ;
- tous les livrables Devpost sont prêts et en anglais.
