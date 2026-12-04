# litha-pause-cafe ☕

> Faites couler le café, pas les performances.

Une fenêtre de chargement où une machine **Litha Espresso** prépare votre boisson au rythme de vos requêtes : le café coule, le lait mousse, le sucre tombe, l'écran rond affiche la progression. Quand tout est chargé, la boisson est prête : la machine vous tend le verre et la fenêtre se ferme. Si une requête échoue… le verre vacille, se renverse et le café coule sur l'égouttoir.

Pensé pour les **attentes longues** (import, génération, synchronisation) : il raconte ce qui se passe, montre que rien n'est bloqué et laisse l'utilisateur réessayer ou annuler.

- **6 boissons** : ristretto, espresso, lungo, cappuccino (cœur en latte art), latte macchiato (tache d'espresso), chocolat chaud, ou `random`
- **Étapes racontées** : « Mouture des grains… », « Extraction de l'espresso… », « Moussage du lait… », synchronisées avec ce qui coule, ou vos propres étapes
- **Humour et anecdotes** en alternance pendant l'attente ; les anecdotes viennent toutes du site et de la présentation de Litha ; tout est remplaçable
- **Ambiance sonore** facultative, désactivée par défaut, fabriquée par le code (aucun fichier audio)
- **Réessayer** après une erreur, **Annuler** une attente qui s'éternise (`AbortSignal`)
- **Progression réelle** de 0 à 100 %, ou **durée inconnue** : l'écran affiche alors « En cours… », sans pourcentage inventé
- **Français et anglais**, tous les textes remplaçables
- **Thème de Noël** : neige, bonnet sur la machine, guimauves sur le chocolat
- **Sucre** : 0 à 3 morceaux, affichés sur l'écran comme sur une vraie machine, qui plongent dans le verre

Côté technique :

- **Fonctionne partout** : Web Component standard, avec React, Vue, Svelte, Angular ou du HTML simple ; surcouche React fournie
- **Léger** : < 18,5 kB (minifié + brotli, illustration comprise), zéro dépendance
- **Accessible** : vraie modale (`<dialog>`), `role="progressbar"`, annonces aux lecteurs d'écran, focus géré, respect de `prefers-reduced-motion`
- **Testé** sur Chromium, Firefox et WebKit (ordinateur, Android, iPhone), avec contrôle d'accessibilité automatique (axe)
- **Économe** : l'animation s'arrête dès que rien ne bouge
- **Compatible SSR** : importable côté serveur sans erreur

## Installation

```sh
npm install litha-pause-cafe
```

## Utilisation

### Le plus simple : `brew()`

`brew()` affiche le loader pendant une tâche, le retire à la fin et renvoie le résultat de la tâche.

```js
import { brew } from "litha-pause-cafe";

// une promesse : durée inconnue
const menu = await brew(fetch("/api/menu").then((r) => r.json()));

// plusieurs promesses : progression réelle, le verre se remplit à chaque tâche terminée
const [user, orders] = await brew([getUser(), getOrders()]);

// une fonction : « Réessayer » en cas d'erreur, « Annuler » si l'attente s'éternise
const report = await brew((signal) => fetch("/api/report", { signal }).then((r) => r.json()));

// une fonction qui connaît sa progression : report(0 à 100)
await brew((signal, report) => upload(file, { signal, onProgress: (percent) => report(percent) }));
```

| Tâche                                   | Progression                                    | En cas d'erreur                                                                       | Annulation                                                                           |
| --------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| promesse                                | durée inconnue                                 | le verre se renverse, la fenêtre se ferme, l'erreur est relancée                      | non                                                                                  |
| tableau de promesses                    | réelle (tâches terminées)                      | idem                                                                                  | non                                                                                  |
| fonction `(signal, report) => promesse` | durée inconnue, ou réelle avec `report(0-100)` | le verre se renverse ; « Réessayer » relance la fonction, « Fermer » relance l'erreur | « Annuler » après 8 s : le signal est annulé, `brew()` rejette avec une `AbortError` |

`brew()` rend la main dès que la tâche est finie, sans attendre que la boisson soit bue. Pour enchaîner plusieurs tâches, passez un tableau ou une seule fonction : deux `brew()` à la suite ouvrent deux fenêtres.

### En HTML

```html
<script type="module" src="https://esm.sh/litha-pause-cafe@1"></script>

<litha-pause-cafe id="loader" drink="cappuccino" sugar="1"></litha-pause-cafe>
<script type="module">
  const loader = document.getElementById("loader");
  loader.progress = 0;
  loader.show();
  loader.progress = 60; // suivez votre progression réelle…
  loader.complete(); // … puis la boisson est prête : l'utilisateur clique sur « Déguster »
</script>
```

Sans `progress`, la durée est inconnue : le verre se remplit de plus en plus lentement, sans jamais être plein avant `complete()`. `close()` arrête tout immédiatement.

### En React

```jsx
import { LithaPauseCafe } from "litha-pause-cafe/react";

<LithaPauseCafe
  open={loading}
  progress={percent}
  drink="latte-macchiato"
  onClose={() => setLoading(false)}
/>;
```

`brew()` est aussi exporté par `litha-pause-cafe/react`. Compatible React 18 et 19.

Pour une durée inconnue, omettez `progress` et passez `done` à `true` à la fin.

### En Vue

```vue
<script setup>
import "litha-pause-cafe";
import { ref } from "vue";

const loading = ref(false);
const percent = ref(0);
</script>

<template>
  <litha-pause-cafe
    :open="loading"
    :progress="percent"
    drink="latte-macchiato"
    @litha-close="loading = false"
  />
</template>
```

Indiquez à Vue que c'est un élément standard, dans `vite.config.js` :

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("litha-") } } });
```

### En Angular

```ts
import { Component, CUSTOM_ELEMENTS_SCHEMA, signal } from "@angular/core";
import "litha-pause-cafe";

@Component({
  selector: "app-import",
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <litha-pause-cafe
      [open]="loading()"
      [progress]="percent()"
      drink="latte-macchiato"
      (litha-close)="loading.set(false)"
    />
  `,
})
export class ImportComponent {
  readonly loading = signal(false);
  readonly percent = signal(0);
}
```

À 100 %, la boisson est prête. `brew()` s'utilise aussi directement dans Vue, Angular ou Svelte, sans rien mettre dans le gabarit. Les exemples React, Vue et Angular tournent dans la démo et sont testés automatiquement.

## Comportement

1. **Préparation** : le verre se remplit couche par couche, le texte raconte l'étape en cours, le sucre tombe aux bons moments.
2. **Attente longue** : après 2,5 s, un trait d'humour s'affiche sous le texte, puis une anecdote, en alternance toutes les 6 s. Après 8 s, une croix « Annuler » apparaît en haut à droite si la tâche peut être annulée.
3. **Prêt** : le loader annonce « prêt » seulement une fois le verre plein. L'utilisateur clique sur « Déguster » (ou `auto-close` ferme seul) : la machine tend le verre et la fenêtre disparaît.
4. **Erreur** : le verre vacille, se renverse, le liquide coule sur l'égouttoir. Ensuite « Réessayer » / « Fermer », ou fermeture automatique.

La fenêtre ne disparaît jamais pendant la préparation, sauf annulation :

| Action             | Préparation                            | Prêt  | Renversé         |
| ------------------ | -------------------------------------- | ----- | ---------------- |
| Échap              | annule, si « Annuler » est affiché     | ferme | comme « Fermer » |
| Clic à l'extérieur | rien (trop facile à faire par mégarde) | ferme | comme « Fermer » |

Avec `prefers-reduced-motion`, plus d'effets animés : pas de verre qui se renverse (le message d'erreur s'affiche directement), pas de sucre qui saute, pas de neige qui tombe, pas de transitions. Le niveau du verre et l'écran suivent toujours la progression.

## API

### Attributs

Un attribut sans valeur s'active par sa seule présence : `sound="false"` active quand même le son. En Vue, écrivez `:sound="actif || null"` ; en Angular, `[attr.sound]="actif ? '' : null"` et `[attr.sugar]="2"`.

| Attribut       | Description                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| `open`         | Affiche la fenêtre (comme `show()`)                                                                      |
| `progress`     | Progression 0–100. Absent : durée inconnue, sans pourcentage                                             |
| `drink`        | `ristretto`, `espresso` (défaut), `lungo`, `cappuccino`, `latte-macchiato`, `chocolat`, `random`         |
| `sugar`        | Nombre de sucres, 0 (défaut) à 3                                                                         |
| `theme`        | `noel` : thème de Noël                                                                                   |
| `lang`         | `fr` ou `en`. Défaut : `lang` de l'élément, d'un parent ou de la page ; une autre langue donne l'anglais |
| `label`        | Texte fixe pendant la préparation (défaut : les étapes de la boisson)                                    |
| `ready-label`  | Texte quand c'est prêt (défaut : « Votre cappuccino est prêt ! »)                                        |
| `error-label`  | Texte quand le verre se renverse (défaut : « Oups… tout est renversé ! »)                                |
| `action-label` | Texte du bouton final (défaut : « Déguster ☕ »)                                                         |
| `no-action`    | Pas de bouton final (avec `auto-close`, ou fermeture par votre code)                                     |
| `auto-close`   | Ferme seul N ms après « prêt »                                                                           |
| `sound`        | Ambiance sonore (désactivée par défaut), avec un bouton pour la couper                                   |
| `no-tips`      | Ni humour ni anecdotes                                                                                   |
| `no-retry`     | Pas de « Réessayer » après une erreur                                                                    |
| `cancelable`   | Propose « Annuler » (automatique quand la tâche est une fonction)                                        |
| `cancel-after` | Délai avant de proposer « Annuler », en ms (défaut 8000)                                                 |
| `state`        | En lecture : `closed`, `brewing`, `ready`, `serving` (le verre est tendu), `spilled`. Utilisable en CSS  |

### Propriétés

| Propriété               | Description                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `open`                  | `boolean`, reflète l'attribut                                                                                  |
| `progress`              | `number \| null` (0–100, `null` = durée inconnue), reflète l'attribut                                          |
| `drink`                 | Identifiant de la boisson                                                                                      |
| `state`                 | État courant (lecture seule)                                                                                   |
| `level`                 | Niveau visé, 0–100 (lecture seule)                                                                             |
| `tips`                  | Messages d'attente (`string[]`), à la place de l'humour et des anecdotes ; `[]` pour aucun                     |
| `texts`                 | En lecture, les textes affichés ; en écriture, ceux à remplacer (voir [Textes et langues](#textes-et-langues)) |
| `LithaPauseCafe.drinks` | Boissons disponibles (`{ id, name }[]`)                                                                        |

### Méthodes

| Méthode                                              | Description                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------------- |
| `show()`                                             | Ouvre et lance le remplissage                                               |
| `complete()`                                         | Termine : la boisson est prête dès que le verre est plein                   |
| `close()`                                            | Ferme (en tendant le verre si la boisson est prête). Renvoie une promesse   |
| `spill()`                                            | Renverse le verre puis ferme. Renvoie une promesse                          |
| `cancel()`                                           | Annule : ferme et interrompt la tâche suivie                                |
| `track(promise \| promise[] \| (signal) => promise)` | Affiche le loader pendant la tâche (comme `brew()`, sans retirer l'élément) |

### Événements

Tous remontent dans le DOM (`bubbles`, `composed`).

| Événement        | Quand                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `litha-open`     | La fenêtre s'ouvre                                                                          |
| `litha-progress` | Le niveau change (`event.detail.progress`, 0–100 ; une estimation si la durée est inconnue) |
| `litha-ready`    | La boisson est prête                                                                        |
| `litha-spill`    | Le verre se renverse (erreur)                                                               |
| `litha-retry`    | L'utilisateur a cliqué sur « Réessayer »                                                    |
| `litha-cancel`   | L'utilisateur a annulé                                                                      |
| `litha-close`    | La fenêtre est fermée                                                                       |

### Options de `brew()`

`lang`, `texts`, `label`, `readyLabel`, `errorLabel`, `actionLabel`, `drink`, `sugar`, `theme`, `sound`, `tips` (`false` pour aucun message), `cancelAfter`, `noRetry`, `autoClose`, `container` (parent, défaut `document.body`) et `style` (variables CSS, ex. `{ "--litha-accent": "#0a7" }`).

### Props React

`open`, `progress`, `done` (appelle `complete()`), `drink`, `sugar`, `theme`, `lang`, `texts`, `label`, `readyLabel`, `errorLabel`, `actionLabel`, `sound`, `tips` (`false` pour aucun message), `cancelable`, `cancelAfter`, `autoClose`, `noAction`, `onReady`, `onClose`, `onCancel`, `className`, `style`. La `ref` donne accès à l'élément.

## Personnalisation

### Couleurs et tailles

```css
litha-pause-cafe {
  --litha-accent: #006638; /* bouton, titre des anecdotes */
  --litha-accent-contrast: #fff; /* texte sur l'accent */
  --litha-surface: #fbf7f1; /* fond de la fenêtre */
  --litha-text: #1d2a22;
  --litha-backdrop: rgb(10 25 16 / 0.55); /* voile derrière la fenêtre */
  --litha-backdrop-blur: 3px; /* flou derrière la fenêtre, 0 pour le désactiver */
  --litha-radius: 24px;
  --litha-size: 280px; /* largeur de la machine */
  --litha-font: Poppins, system-ui, sans-serif;
}
```

| Variables                                                                              | Rôle                                                                                                     |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `--litha-metal`                                                                        | carrosserie de la machine ; `--litha-metal-light`, `-dark` et `-shadow` en découlent, remplaçables aussi |
| `--litha-screen`, `--litha-screen-ui`                                                  | écran rond et sa jauge                                                                                   |
| `--litha-coffee`, `--litha-crema`, `--litha-milk`, `--litha-foam`, `--litha-chocolate` | couleurs des boissons                                                                                    |

### Parts

Pour aller plus loin avec `::part()` : `dialog`, `stage`, `machine`, `label`, `tip`, `action`, `retry`, `dismiss`, `cancel`, `sound`.

```css
litha-pause-cafe::part(action) {
  border-radius: 8px;
}
```

### Textes et langues

Le français et l'anglais sont fournis. La propriété `texts` (option `texts` de `brew()`, prop React `texts`) remplace ce que vous voulez :

```js
await brew(chargerEspaceClient(), {
  texts: {
    // une liste d'étapes à vous, répartie sur la progression…
    steps: ["Connexion…", "Récupération des commandes…", "Préparation du tableau de bord…"],
    ready: "Votre espace client est prêt !", // {drink} = nom de la boisson
    action: "Entrer",
    tips: ["Vos factures sont disponibles dans l'onglet « Documents »."],
    drinks: { cappuccino: "Cappuccino maison" },
  },
});
```

| Clé                                        | Texte                                                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `steps`                                    | Liste d'étapes, ou étapes du café : `grinding`, `preparingChocolate`, `espresso`, `espressoThroughMilk`, `crema`, `milk`, `foam`, `chocolate`, `other` |
| `ready`                                    | Message final (`{drink}` = nom de la boisson)                                                                                                          |
| `error`                                    | Message après un renversement                                                                                                                          |
| `action`, `retry`, `dismiss`               | Boutons « Déguster », « Réessayer », « Fermer »                                                                                                        |
| `cancel`                                   | Libellé (lecteur d'écran, infobulle) de la croix d'annulation                                                                                          |
| `cancelled`                                | Message de l'`AbortError` renvoyée quand on annule                                                                                                     |
| `tipTitle`, `tips`                         | Titre des anecdotes (« Le saviez-vous ? ») et anecdotes. Vos `tips` retirent aussi nos traits d'humour                                                 |
| `jokes`                                    | Traits d'humour ; `[]` pour aucun                                                                                                                      |
| `mute`, `unmute`                           | Bouton du son                                                                                                                                          |
| `screenBusy`, `screenReady`, `screenError` | Écran de la machine (« En cours… », « Prêt ✓ », « Oups ! »)                                                                                            |
| `drinks`                                   | Noms des boissons, par identifiant                                                                                                                     |

Les textes complets de chaque langue sont exportés (`LOCALES`) : partez-en pour ajouter une langue.

**Textes longs** : rien n'est jamais coupé. Les textes passent à la ligne, la fenêtre s'agrandit vers le bas sans déplacer la machine, et le nom de la boisson se réduit ou passe sur deux lignes dans l'écran rond. Pour un rendu soigné, visez moins de 40 caractères pour les étapes et les messages, 20 pour un bouton et 120 pour une anecdote.

### Ambiance sonore

```js
await brew(task, { sound: true });
```

Le verre qui se pose, un filet de petites bulles (de plus en plus aiguës quand le verre se remplit), le sucre, deux notes douces quand c'est prêt : tout est synthétisé avec Web Audio. Sans `sound`, aucun moteur audio n'est créé. L'utilisateur peut couper le son dans la fenêtre, et son choix vaut pour les chargements suivants de la page. Les navigateurs n'autorisent le son qu'après un premier clic sur la page.

### Nom de balise

Le composant s'enregistre sous `<litha-pause-cafe>` à l'import. Pour un autre nom : `defineLithaPauseCafe("mon-loader")`.

## Compatibilité

Navigateurs récents (Chrome, Edge, Firefox, Safari, sur ordinateur et mobile) : `<dialog>`, Shadow DOM, Web Animations, `color-mix()`. Importable côté serveur (Next.js, Nuxt, Astro…) : le composant ne s'active que dans le navigateur.

## Contribuer

Le fonctionnement interne (modules, états, rendu, physique du liquide) est décrit dans [ARCHITECTURE.md](./ARCHITECTURE.md).

## Licence

MIT pour le code. Le logo Litha Espresso reste la propriété de Litha Espresso (utilisé dans le cadre de son défi Nuit de l'Info 2026).
