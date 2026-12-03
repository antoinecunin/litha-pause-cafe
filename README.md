# Litha : Nuit de l'Info 2026

Défi **Litha Coffee Loading** : paquet npm `litha-coffee-loader` + page de démo.

- [Documentation du paquet](packages/litha-coffee-loader/README.md) (utilisation, API, personnalisation)
- [Architecture](packages/litha-coffee-loader/ARCHITECTURE.md) (fonctionnement interne, pour contribuer)

```
packages/litha-coffee-loader   le paquet publié sur npm
apps/demo                      la page de démo (Vite + React)
```

## Commandes

| Commande       | Rôle                                                                      |
| -------------- | ------------------------------------------------------------------------- |
| `pnpm install` | Installe tout                                                             |
| `pnpm dev`     | Démo sur http://localhost:5173 (rechargement auto)                        |
| `pnpm verify`  | Toute la chaîne qualité : Biome, types, tests, build, lint du paquet, e2e |
| `pnpm fix`     | Formate et corrige automatiquement                                        |

Scripts de captures (avec la démo lancée) : `node apps/demo/scripts/navigateurs.mjs` compare Chromium, Firefox et WebKit aux mêmes instants ; `node apps/demo/scripts/capture.mjs` découpe une animation image par image.

## Kit qualité

TypeScript strict · Biome (lint + format, règles a11y) · Vitest + happy-dom · Playwright + axe-core (Chrome, Firefox, WebKit, Android et iPhone simulés) · publint + attw + size-limit (qualité du paquet npm) · lefthook (format au commit, typecheck au push) · GitHub Actions.

## Licence

Code sous licence [MIT](LICENSE). Le logo Litha Espresso (`packages/litha-coffee-loader/src/logo.ts`) n'en fait pas partie : il reste la propriété de Litha Espresso.
