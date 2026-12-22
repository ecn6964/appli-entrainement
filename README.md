# Appli d'entraînement à la maison (MVP v0.1)

PWA hors ligne pour iPhone et iPad. Données stockées uniquement sur l'appareil (IndexedDB), export/import JSON.

## Commandes
- `npm install` puis `npm run dev` : développement
- `npm test` : tests du moteur (Vitest)
- `npm run build` : version de production dans `dist/` (à servir en HTTPS)

## Organisation
- `src/engine/` : moteur pur, sans interface ni stockage
  - `params.ts` : **tous les seuils** (questionnaire, douleur, paliers épaule, plan hebdo, tests → niveaux). À recaler ici.
  - `exercises.ts` : bibliothèque d'exercices (données)
  - `decision.ts` : décision du jour (forme, sport en club, maladie, commotion, douleur, épaule, charge)
  - `generate.ts` : génération de la séance (gabarits de blocs, niveaux, durée 30-40 min)
  - `pain.ts`, `outcome.ts`, `steps.ts`, `load.ts`, `levels.ts`, `dates.ts`
  - `effort.ts` : échelle d'effort (repères de 0 à 10)
- `src/store/db.ts` : IndexedDB, export/import, migration de schéma
- `src/ui/` : écrans (Preact)
- `src/sw-template.js` : service worker (cache complet, hors ligne)
- `tests/` : tests du moteur, du lecteur et de l'export

## Références
Seuils et règles : voir `src/engine/params.ts`.
