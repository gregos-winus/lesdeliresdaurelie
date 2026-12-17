# Les délires d'Aurélie

Progressive web app (installable sur téléphone et ordinateur, utilisable hors ligne).

## Stack

- [Vite](https://vite.dev) + React + TypeScript
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app) pour le manifest et le service worker (mode hors ligne)
- Stockage dans le navigateur avec IndexedDB (`src/storage/`). Les écrans passent par l'interface `Repository`, qu'on pourra brancher plus tard sur une vraie base de données.

## Commandes

```bash
npm install          # installer les dépendances
npm run dev          # lancer en local sur http://localhost:5173
npm test             # lancer les tests
npm run build        # construire la version de production dans dist/
npm run preview      # tester la version de production en local (le mode hors ligne y fonctionne)
npm run generate-pwa-assets  # régénérer les icônes à partir de public/favicon.svg
npm run generate-exemple     # régénérer les fichiers du projet exemple (plans, maquette 3D, PDF) dans public/exemple/
```

## Mise en ligne

Chaque push sur `main` construit l'app et la publie sur GitHub Pages (`.github/workflows/deploy.yml`).
À faire une fois : dans les réglages du dépôt, **Settings → Pages → Source : GitHub Actions**.

## Projet exemple

Menu des projets → « Découvrir le projet exemple » (ou « Gérer les projets » → Projet exemple) : une maison de 140 m²
construite par un promoteur entre janvier 2027 et juin 2028 pour 900 000 €, avec tous les onglets remplis.
Les données sont dans `src/exemple/data.ts`, le chargement dans `src/exemple/seed.ts` et les fichiers dans
`public/exemple/` (fabriqués par `scripts/exemple/`, qui utilise Playwright).
