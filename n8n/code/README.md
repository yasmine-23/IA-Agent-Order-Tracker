# Code des nœuds n8n

- `lib/*.js` : fonctions pures, **testées hors n8n** avec `node --test tests/js`.
- `nodes/*.js` : le corps de chaque nœud Code (il appelle les fonctions de `lib/`).
- `n8n/build_workflows.py` colle automatiquement les `lib/` nécessaires en tête
  de chaque nœud Code et produit `n8n/workflows/*.json` (à importer dans n8n).

**Ne modifiez jamais le code directement dans l'éditeur n8n** : modifiez le
fichier ici, relancez `make workflows`, réimportez. Sinon le dépôt et la démo
divergent.

Convention : chaque fichier de `lib/` se termine par
`if (typeof module !== 'undefined' && module.exports) { module.exports = {...} }`
pour être utilisable à la fois par Node (tests) et dans n8n (code collé).
