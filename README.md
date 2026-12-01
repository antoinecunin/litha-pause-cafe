# Litha : Nuit de l'Info 2026

Défi **Litha Coffee Loading** : paquet npm `litha-coffee-loader` + page de démo.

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

## Kit qualité

TypeScript strict · Biome (lint + format, règles a11y) · Vitest + happy-dom · Playwright + axe-core (desktop + mobile) · publint + attw + size-limit (qualité du paquet npm) · lefthook (format au commit, typecheck au push) · GitHub Actions.
