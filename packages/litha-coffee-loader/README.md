# litha-coffee-loader ☕

> Faites couler le café, pas les performances.

Une fenêtre de chargement où une machine **Litha Espresso** prépare votre boisson au rythme de vos requêtes : le café coule, le lait mousse, le sucre tombe, l'écran rond affiche la progression. Quand tout est chargé, la boisson est prête : la machine vous tend le verre et la fenêtre se ferme. Si une requête échoue… le verre vacille, se renverse et le café coule sur l'égouttoir.

- **6 boissons** : ristretto, espresso, lungo, cappuccino (latte art en cœur), latte macchiato (tache d'espresso), chocolat chaud, ou `random`
- **Étapes racontées** : « Mouture des grains… », « Extraction de l'espresso… », « Moussage du lait… », synchronisées avec ce qui coule
- **Anecdotes Litha** pendant les attentes longues (torréfaction au bois, voilier-cargo…), remplaçables via `tips`
- **Réessayer** : si la tâche est une fonction et échoue, le verre se renverse et l'utilisateur peut relancer
- **Annuler** : après 8 s (réglable), un bouton discret interrompt la tâche (`AbortSignal`)
- **Thème de Noël** : `theme="noel"` (nuit d'hiver, neige, bonnet sur la machine)
- **Sucre** : 0 à 3 morceaux, affichés sur l'écran comme sur une vraie machine, qui plongent dans le verre avec éclaboussure

- **Fonctionne partout** : Web Component standard, compatible React, Vue, Svelte, Angular ou HTML simple
- **Léger** : < 17 kB (minifié + brotli, illustration comprise), zéro dépendance
- **Accessible** : vraie modale (`<dialog>`), `role="progressbar"`, annonces lecteur d'écran, focus géré, respect de `prefers-reduced-motion`
- **Progression réelle ou simulée** : suivez vos promesses, ou laissez la machine estimer
- **Français et anglais** : la langue de la page est suivie automatiquement ; tous les textes sont remplaçables
- **Personnalisable** : variables CSS, `::part()`, textes, fermeture automatique
- **Compatible SSR** : importable côté serveur sans erreur

## Installation

```sh
npm install litha-coffee-loader
```

## Utilisation

### Le plus simple : `brew()`

```js
import { brew } from "litha-coffee-loader";

const menu = await brew(fetch("/api/menu").then((r) => r.json()));
```

Avec plusieurs tâches, la progression est **réelle** (le verre se remplit à chaque tâche terminée) :

```js
const [user, orders] = await brew([getUser(), getOrders()]);
```

Si une tâche échoue, la fenêtre se ferme et l'erreur est relancée.

### En HTML

```html
<script type="module" src="https://esm.sh/litha-coffee-loader"></script>

<litha-coffee-loader id="loader" progress="0"></litha-coffee-loader>
<script type="module">
  const loader = document.getElementById("loader");
  loader.show();
  loader.progress = 60;
  loader.complete();
</script>
```

### En React

```jsx
import { LithaCoffeeLoader } from "litha-coffee-loader/react";

<LithaCoffeeLoader
  open={loading}
  progress={percent}
  done={percent === 100}
  onClose={() => setLoading(false)}
/>;
```

## API

### Attributs

| Attribut       | Description                                                                             |
| -------------- | --------------------------------------------------------------------------------------- |
| `open`         | Affiche la fenêtre                                                                      |
| `progress`     | Progression 0–100. Absent : progression simulée                                         |
| `lang`         | `fr` ou `en` (défaut : `lang` du parent ou de la page ; autre langue → anglais)         |
| `label`        | Texte fixe pendant la préparation (défaut : les étapes de la boisson)                   |
| `ready-label`  | Texte quand c'est prêt (défaut : « Votre cappuccino est prêt ! »)                       |
| `action-label` | Texte du bouton (défaut : « Déguster ☕ »)                                              |
| `auto-close`   | Ferme automatiquement N ms après « prêt »                                               |
| `no-action`    | Masque le bouton « Déguster »                                                           |
| `drink`        | `ristretto`, `espresso`, `lungo`, `cappuccino`, `latte-macchiato`, `chocolat`, `random` |
| `sugar`        | Nombre de sucres, 0 à 3                                                                 |
| `error-label`  | Texte quand le verre se renverse                                                        |
| `theme`        | `noel` : thème de Noël                                                                  |
| `no-tips`      | Pas d'anecdotes                                                                         |
| `no-retry`     | Pas de bouton « Réessayer » après une erreur                                            |
| `cancelable`   | Propose « Annuler » (automatique quand `track` reçoit une fonction)                     |
| `cancel-after` | Délai avant de proposer « Annuler » (ms, défaut 8000)                                   |

### Méthodes

| Méthode                                              | Description                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `show()`                                             | Ouvre et lance le remplissage                                                        |
| `complete()`                                         | Termine : le café est prêt                                                           |
| `close()`                                            | Ferme (en tendant le verre). Renvoie une promesse                                    |
| `spill()`                                            | Renverse le verre puis ferme                                                         |
| `cancel()`                                           | Annule : ferme et interrompt la tâche                                                |
| `track(promise \| promise[] \| (signal) => promise)` | Affiche le loader pendant la tâche. Avec une fonction : « Réessayer » et « Annuler » |

### Événements

`litha-open`, `litha-progress` (`detail.progress`), `litha-ready`, `litha-spill`, `litha-retry`, `litha-cancel`, `litha-close`.

Fermeture : bouton « Déguster », touche Échap ou clic à l'extérieur, **uniquement une fois la boisson prête** (jamais pendant un chargement).

### Personnalisation

```css
litha-coffee-loader {
  --litha-accent: #c8102e; /* marque, bouton */
  --litha-machine: #2b2b2f; /* corps de la machine */
  --litha-coffee: #3b2014; /* café */
  --litha-crema: #c8935a; /* crème */
  --litha-surface: #fffaf3; /* fond de la fenêtre */
  --litha-text: #2a1a12;
  --litha-backdrop: rgb(20 12 8 / 0.55);
  --litha-backdrop-blur: 3px; /* flou derrière la fenêtre, 0 pour le désactiver */
  --litha-size: 220px; /* taille de la machine */
}
litha-coffee-loader::part(action) {
  border-radius: 8px;
}
```

### Textes et langues

Le français et l'anglais sont fournis. La langue vient de l'attribut `lang` de l'élément, d'un parent ou de la page. Pour tout autre texte, la propriété `texts` (ou l'option `texts` de `brew()` et la prop React) remplace ce que vous voulez :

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

Clés disponibles : `steps` (liste, ou étapes du café : `grinding`, `espresso`, `milk`…), `ready`, `error`, `action`, `retry`, `dismiss`, `cancel`, `cancelled`, `tipTitle`, `screenReady`, `screenError`, `drinks`, `tips`. Les textes complets de chaque langue sont exportés (`LOCALES`) : partez-en pour une nouvelle langue.

**Textes longs** : rien n'est jamais coupé. Les textes passent à la ligne, la fenêtre s'agrandit vers le bas sans déplacer la machine, et le nom de la boisson se réduit ou passe sur deux lignes dans l'écran rond. Pour un rendu soigné, visez moins de 40 caractères pour les étapes et les messages, 20 pour un bouton et 120 pour une anecdote.

Parts disponibles : `dialog`, `stage`, `machine`, `label`, `tip`, `action`, `retry`, `dismiss`, `cancel`.

## Licence

MIT pour le code. Le logo Litha Espresso reste la propriété de Litha Espresso (utilisé dans le cadre de son défi Nuit de l'Info 2026).
