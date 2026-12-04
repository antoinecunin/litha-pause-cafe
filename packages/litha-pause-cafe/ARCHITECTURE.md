# Architecture de litha-pause-cafe

Ce document explique comment le composant fonctionne de l'intérieur, pour le modifier sans le casser. L'utilisation est décrite dans le [README](./README.md).

## Vue d'ensemble

Un **Web Component** (`<litha-pause-cafe>`) avec Shadow DOM, sans dépendance. Tout le visuel est un **SVG** généré une fois (la machine), que le composant met à jour : niveau du liquide, écran, filets, effets. Les animations ponctuelles (sucre, éclaboussure, gouttes) utilisent la Web Animations API ; les animations continues (vapeur, neige, filets) sont en CSS.

| Module           | Rôle                                                                                      | DOM ? |
| ---------------- | ----------------------------------------------------------------------------------------- | ----- |
| `index.ts`       | Point d'entrée : enregistre la balise, `brew()`, exports publics                          | oui   |
| `react.tsx`      | Surcouche React (props → attributs et méthodes)                                           | oui   |
| `element.ts`     | Le composant : états, cycle de vie, tâches suivies, minuteries, boucle d'animation, rendu | oui   |
| `machine.ts`     | Le SVG de la machine et ses dimensions (`GLASS`, `SCREEN`, `TRAY`, `PIVOT`)               | non   |
| `liquid.ts`      | Physique du liquide : volumes, couches, renversement (`Spill`)                            | non   |
| `geometry.ts`    | Rotation, aire d'un polygone sous une ligne, niveau pour un volume donné                  | non   |
| `drinks.ts`      | Les boissons : couches (du bas vers le haut) et finition                                  | non   |
| `art.ts`         | Dessins des finitions (latte art, cacao, guimauves)                                       | non   |
| `effects.ts`     | Animations ponctuelles : sucre, éclaboussure, gouttes                                     | oui   |
| `sound.ts`       | Ambiance sonore facultative (Web Audio), créée seulement avec `sound`                     | oui   |
| `screen-text.ts` | Textes de l'écran rond : réduction de la police, nom sur deux lignes                      | oui   |
| `progress.ts`    | Courbe de la progression simulée                                                          | non   |
| `texts.ts`       | Textes (français, anglais), remplacements, étapes de préparation                          | non   |
| `styles.ts`      | CSS du Shadow DOM, variables `--litha-*`, thème de Noël, `prefers-reduced-motion`         | non   |
| `dom.ts`         | Utilitaires (`svgEl`, `wait`, `clamp`, `canAnimate`)                                      | oui   |

Les modules « sans DOM » sont testés directement (`test/modules.test.ts`) ; le composant l'est dans un DOM simulé (`test/element.test.ts`) et dans de vrais navigateurs (`apps/demo/e2e`).

## États

L'état est reflété dans l'attribut `state` (le CSS s'en sert pour les couleurs, la sortie, les boutons).

```mermaid
stateDiagram-v2
  [*] --> closed
  closed --> brewing: show() / open / track()
  brewing --> ready: complete(), une fois le verre plein
  brewing --> spilled: la tâche échoue / spill()
  brewing --> closed: cancel() / close()
  ready --> serving: « Déguster », Échap, clic extérieur, auto-close
  serving --> closed: après 750 ms (le verre est tendu)
  spilled --> brewing: « Réessayer »
  spilled --> closed: « Fermer », ou seul sans réessai
```

Règles à respecter :

- **On ne ferme jamais pendant `brewing`** sauf annulation explicite : Échap n'annule que si la croix est affichée, un clic à l'extérieur ne fait rien. Si le navigateur ferme la `<dialog>` de lui-même, elle est rouverte (écouteur `close`).
- **« Prêt » n'est annoncé que verre plein** : `complete()` met la cible à 100 et laisse la boucle finir le remplissage (`#completing`), puis appelle `#becomeReady()`.
- **Sessions** : `#closes` est incrémenté à chaque fermeture. Une suite asynchrone (fin d'une tâche, fin du renversement) vérifie que sa fenêtre n'a pas été fermée avant d'agir dessus.
- **Réouverture** : `show()` ou `track()` pendant la fermeture la termine aussitôt, sans émettre `litha-close` (un composant piloté par cet événement se refermerait).

## Progression : cible et affichage

Deux valeurs :

- `#target` : la progression logique (0–100), donnée par `progress`, par `track()` ou, si la durée est inconnue, par la **simulation** ;
- `#shown` : ce qui est affiché ; elle rattrape la cible en suivant le temps écoulé (mouvement fluide même si la progression avance par à-coups, et même durée sur un appareil lent).

La simulation (`progress.ts`) suit `p = départ + reste × t / (t + 3 s)` : la moitié du chemin en 3 s, 90 % vers 27 s, 95 % vers 1 min. Elle ralentit sans jamais s'arrêter et plafonne à 99 % : seule la vraie fin remplit le verre. Cette valeur ne sert qu'au dessin du verre : sans progression réelle (`#indeterminate`), l'écran affiche « En cours… » avec un arc qui tourne, et la `progressbar` n'a pas d'`aria-valuenow`.

## Boucle d'animation et rendu

`#loop()` lance une boucle `requestAnimationFrame` qui, à chaque image :

1. fait avancer le renversement (`Spill.step`) ou rapproche `#shown` de `#target` ;
2. dessine (`#paint`) et met à jour les textes (`#render`) ;
3. **s'arrête d'elle-même au repos** (niveau atteint, renversement figé). `#setTarget()` la relance.

Le rendu est séparé en deux :

- `#render()` : textes et boutons (étape en cours, message final, `aria-valuenow`, visibilité des boutons) ;
- `#paint()` : le SVG (liquide, filets, écran, finition, sucre).

Les deux sont idempotents : on peut les appeler à tout moment, ils reflètent l'état courant.

## Le liquide

Le verre peut pivoter, mais la surface d'un liquide reste **horizontale**. Le liquide est donc dessiné en coordonnées « monde » (bandes horizontales) puis découpé par le contour du verre, qui pivote avec lui :

- le volume d'une boisson est une **aire** (unités SVG²) de l'intérieur du verre ;
- pour un angle donné, `levelFor()` cherche (par dichotomie) la hauteur de surface qui contient ce volume ;
- chaque couche (café, crema, lait, mousse, chocolat) devient une bande entre deux hauteurs (`liquidBands`).

**Renversement** (`Spill`) : le verre vacille, bascule de 90° autour de son coin inférieur gauche (`PIVOT`) et rebondit (`spillAngle`). À chaque image, le liquide au-dessus du bord le plus bas s'écoule avec un débit limité, forme un filet jusqu'à l'égouttoir et une flaque qui s'étale ; si elle déborde, trois gouttes tombent au plus.

## Calques SVG du verre

De l'arrière vers l'avant, dans `<g class="cup">` :

| Calque                    | Contenu                                | Découpé par                                 |
| ------------------------- | -------------------------------------- | ------------------------------------------- |
| `.sugar-layer`            | le sucre qui plonge                    | l'ouverture du verre (`mouth-clip`)         |
| `.liquid`                 | les bandes de liquide                  | l'intérieur du verre (`glass-clip`, pivote) |
| `.bubbles`, `.art`, `.fx` | bulles, finition, éclaboussures        | l'intérieur du verre                        |
| `.glass-group`            | paroi, reflet, logo                    | —                                           |
| `.spill-stream`           | le filet du renversement               | —                                           |
| `.sugar-front`            | le sucre qui saute par-dessus la paroi | —                                           |

Le sucre change de calque en cours d'animation : il saute **devant** le verre, puis passe **derrière** la paroi avant pour plonger dans le liquide.

## Textes

`texts.ts` fournit les textes français et anglais (`LOCALES`). La langue vient de l'attribut `lang` de l'élément, d'un parent ou de la page (`localeFor`) ; les remplacements (`texts`) sont fusionnés par-dessus (`resolveTexts`). Les attributs `label`, `ready-label`… restent prioritaires.

Les anecdotes doivent rester **vérifiables** : la source de chacune est notée en tête de `texts.ts`.

## Accessibilité

- Vraie modale (`<dialog>` + `showModal()`) : focus piégé, reste de la page inerte.
- `role="progressbar"` avec `aria-valuenow` (absent si la durée est inconnue) et `aria-valuetext` ; le texte d'étape est une région `aria-live="polite"`.
- Le focus va sur « Déguster » quand c'est prêt, sur « Réessayer » après une erreur.
- `prefers-reduced-motion` : animations CSS coupées, pas de renversement animé ni de sucre qui saute.
- Contrastes vérifiés par axe dans les tests (thèmes Litha et Noël).

## Recettes

**Ajouter une boisson** : une entrée dans `DRINKS` (`drinks.ts`) avec ses couches (du bas vers le haut, somme des hauteurs ≤ 1) et sa finition (`tiger`, `heart`, `spot`, `cocoa`). Ajouter sa traduction anglaise dans `LOCALES.en.drinks` si le nom change.

**Ajouter une finition** : un dessin dans `ART` (`art.ts`), en coordonnées centrées sur la surface ; les classes `stroke`, `grow` et `fall` donnent les animations d'apparition.

**Ajouter une langue** : un objet `LoaderTexts` complet dans `LOCALES` (`texts.ts`), puis l'ajouter au test des langues. `localeFor` le choisira d'après le code de langue.

## Vérifier une modification

```sh
pnpm verify   # Biome, types, tests unitaires, build, qualité du paquet, tests navigateurs
pnpm dev      # démo avec rechargement, sur http://localhost:5173

# avec la démo lancée : captures des mêmes instants sur Chromium, Firefox et WebKit
node apps/demo/scripts/navigateurs.mjs [url] [dossier]
```

Les tests navigateurs tournent sur Chrome, Firefox, WebKit, un Android et un iPhone simulés, avec un contrôle d'accessibilité axe.
