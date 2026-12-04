import { type Drink, pouringLayer } from "./drinks";

/** Étapes de préparation, selon ce qui coule dans le verre. */
export interface CoffeeSteps {
  grinding: string;
  preparingChocolate: string;
  espresso: string;
  /** Espresso versé sur le lait (latte macchiato). */
  espressoThroughMilk: string;
  crema: string;
  milk: string;
  foam: string;
  chocolate: string;
  other: string;
}

/** Tous les textes affichés par le loader. `{drink}` est remplacé par le nom de la boisson. */
export interface LoaderTexts {
  /**
   * Étapes affichées pendant la préparation : celles du café, ou une liste à vous
   * (« Connexion… », « Chargement des données… ») répartie sur la progression.
   */
  steps: CoffeeSteps | readonly string[];
  ready: string;
  error: string;
  action: string;
  retry: string;
  dismiss: string;
  cancel: string;
  /** Message de l'erreur (AbortError) renvoyée quand on annule. */
  cancelled: string;
  tipTitle: string;
  /** Bouton du son (ambiance sonore activée par `sound`). */
  mute: string;
  unmute: string;
  /** Écran de la machine ; `screenBusy` remplace le pourcentage quand la durée est inconnue. */
  screenBusy: string;
  screenReady: string;
  screenError: string;
  /** Noms des boissons, par identifiant (le nom par défaut de la boisson sinon). */
  drinks: Record<string, string>;
  /** Anecdotes affichées pendant les attentes longues, sous le titre `tipTitle`. */
  tips: readonly string[];
  /** Traits d'humour, en alternance avec les anecdotes. */
  jokes: readonly string[];
}

/** Textes à remplacer : tout est facultatif, y compris dans `steps` et `drinks`. */
export type TextsOverride = Partial<Omit<LoaderTexts, "steps" | "drinks">> & {
  steps?: Partial<CoffeeSteps> | readonly string[];
  drinks?: Record<string, string>;
};

/**
 * Anecdotes : uniquement des faits publiés par Litha (vérifiés le 1er décembre 2026), rien d'inventé.
 * - présentation du défi Nuit de l'Info 2026 : rémunération équitable, emballages biosourcés,
 *   Chartres (2021, Le Coudray, fontaines à eau et snacking) ;
 * - https://www.litha-espresso.fr/ : Vincent Ballot MOF, CO₂ −70 %, Colombie en voilier-cargo,
 *   cycle de vie dès 2020, plus de 50 agences ;
 * - https://www.litha-espresso.fr/qualite-du-cafe/ : première éco-torréfaction aux pellets en France,
 *   pellets locaux issus de déchets, tout en interne ;
 * - https://www.litha-espresso.fr/demarche-rse/ : 73 % des petits producteurs, café coté en bourse.
 * Typographie : espace fine insécable avant ! et ? (U+202F), insécable avant : et % (U+00A0).
 */
const fr: LoaderTexts = {
  steps: {
    grinding: "Mouture des grains…",
    preparingChocolate: "Préparation du chocolat…",
    espresso: "Extraction de l'espresso…",
    espressoThroughMilk: "L'espresso traverse le lait…",
    crema: "La crema se forme…",
    milk: "Le lait chaud coule…",
    foam: "Moussage du lait…",
    chocolate: "Le chocolat chaud coule…",
    other: "Préparation…",
  },
  ready: "Votre {drink} est prêt !",
  error: "Oups… tout est renversé !",
  action: "Déguster ☕",
  retry: "Réessayer",
  dismiss: "Fermer",
  cancel: "Annuler le chargement",
  cancelled: "Chargement annulé",
  tipTitle: "Le saviez-vous ?",
  mute: "Couper le son",
  unmute: "Activer le son",
  screenBusy: "En cours…",
  screenReady: "Prêt ✓",
  screenError: "Oups !",
  drinks: {},
  tips: [
    "Litha Espresso est la première éco-torréfaction aux pellets de bois de France.",
    "Grâce aux pellets de bois, Litha réduit de 70\u00a0% les émissions de CO₂ de sa torréfaction.",
    "Les pellets de Litha viennent d'entreprises locales qui n'utilisent que des déchets.",
    "Les recettes Litha sont co-développées avec Vincent Ballot, Meilleur Ouvrier de France torréfacteur.",
    "Litha a importé ses premiers cafés de Colombie à bord d'un voilier-cargo.",
    "Dès 2020, Litha a analysé le cycle de vie complet d'une tasse de café pour en réduire l'impact.",
    "Chez Litha, tout se fait en interne\u00a0: choix du café vert, torréfaction, contrôle qualité et conditionnement.",
    "Litha Espresso privilégie une rémunération équitable des producteurs de café.",
    "Litha Espresso privilégie des emballages biosourcés.",
    "Les petits producteurs assurent 73\u00a0% de la production mondiale de café.",
    "Comme l'or, le café est coté en bourse\u00a0: son prix peut varier très fortement.",
    "Litha Espresso compte plus de 50 agences partout en France.",
    "Depuis 2021, Litha Espresso Chartres accompagne les professionnels d'Eure-et-Loir.",
    "Litha Espresso Chartres est implantée au Coudray, près de Chartres.",
    "Litha Espresso Chartres propose aussi des fontaines à eau et des coins snacking.",
  ],
  jokes: [
    "Aucun café n'a été renversé pendant ce chargement. Pour l'instant.",
    "Un collègue approche\u202f? Dites que ça compile.",
    "Souffler sur l'écran ne refroidira pas le café. On a vérifié.",
    "C'est le bon moment pour avoir l'air concentré.",
    "Recharger la page n'a jamais fait couler un café plus vite.",
    "Votre dernier café a refroidi à côté du clavier. Celui-ci a ses chances.",
    "Le serveur aussi aurait bien pris un café.",
    "Pour une vraie tasse, il faudra quand même se lever.",
    "Regarder la machine ne l'accélère pas, mais personne n'a jamais pu s'en empêcher.",
    "«\u00a0Chez moi, ça coule\u00a0», a répondu le développeur.",
  ],
};

const en: LoaderTexts = {
  steps: {
    grinding: "Grinding the beans…",
    preparingChocolate: "Preparing the chocolate…",
    espresso: "Pulling the espresso…",
    espressoThroughMilk: "Espresso seeping through the milk…",
    crema: "The crema is forming…",
    milk: "Pouring hot milk…",
    foam: "Frothing the milk…",
    chocolate: "Pouring hot chocolate…",
    other: "Preparing…",
  },
  ready: "Your {drink} is ready!",
  error: "Oops… it all spilled!",
  action: "Enjoy ☕",
  retry: "Try again",
  dismiss: "Close",
  cancel: "Cancel loading",
  cancelled: "Loading cancelled",
  tipTitle: "Did you know?",
  mute: "Mute",
  unmute: "Unmute",
  screenBusy: "Brewing…",
  screenReady: "Ready ✓",
  screenError: "Oops!",
  drinks: { chocolat: "Hot chocolate" },
  tips: [
    "Litha Espresso is France's first eco-roaster running on wood pellets.",
    "Thanks to wood pellets, Litha cuts the CO₂ emissions of its roasting by 70%.",
    "Litha's pellets come from local companies that use nothing but waste.",
    "Litha's blends are co-developed with Vincent Ballot, a Meilleur Ouvrier de France roaster.",
    "Litha imported its first Colombian coffees aboard a cargo sailboat.",
    "In 2020, Litha analysed the full life cycle of a cup of coffee to reduce its impact.",
    "Litha does everything in-house: green coffee selection, roasting, quality control and packing.",
    "Litha Espresso favours fair pay for coffee growers.",
    "Litha Espresso favours bio-based packaging.",
    "Smallholders grow 73% of the world's coffee.",
    "Like gold, coffee is traded on the stock market, so its price can swing sharply.",
    "Litha Espresso has more than 50 branches across France.",
    "Since 2021, Litha Espresso Chartres has served businesses in Eure-et-Loir.",
    "Litha Espresso Chartres is based in Le Coudray, near Chartres.",
    "Litha Espresso Chartres also offers water fountains and snack corners.",
  ],
  jokes: [
    "No coffee was spilled during this loading. So far.",
    "Someone coming? Tell them it's compiling.",
    "Blowing on the screen won't cool the coffee. We checked.",
    "Now is a good time to look focused.",
    "Reloading the page has never made a coffee pour faster.",
    "Your last coffee went cold next to the keyboard. This one has a chance.",
    "The server could have used a coffee too.",
    "For an actual cup, you will still have to stand up.",
    "Watching the machine doesn't speed it up, yet nobody has ever looked away.",
    '"It pours on my machine," said the developer.',
  ],
};

/** Langues fournies. Une autre langue : passer tous ses textes via `texts`. */
export const LOCALES = { fr, en } as const satisfies Record<string, LoaderTexts>;
export type Locale = keyof typeof LOCALES;

/** Anecdotes Litha en français (compatibilité). */
export const TIPS: readonly string[] = fr.tips;

/** Langue utilisée pour un code BCP 47 (`fr-CA` → fr) : anglais pour toute langue non fournie, français si aucune. */
export function localeFor(lang: string | null | undefined): Locale {
  const code = (lang ?? "").trim().toLowerCase().split("-")[0];
  if (!code) return "fr";
  return code in LOCALES ? (code as Locale) : "en";
}

/** Textes d'une langue, avec les remplacements fournis. */
export function resolveTexts(locale: Locale, override?: TextsOverride): LoaderTexts {
  const base = LOCALES[locale];
  if (!override) return base;
  const { steps } = override;
  return {
    ...base,
    ...defined(override),
    // vos anecdotes remplacent aussi nos traits d'humour
    jokes: override.jokes ?? (override.tips ? [] : base.jokes),
    steps: isList(steps) ? steps : { ...(base.steps as CoffeeSteps), ...defined(steps) },
    drinks: { ...base.drinks, ...override.drinks },
  };
}

/** Sans les clés à `undefined` (texte facultatif non renseigné) : elles gardent le texte d'origine. */
const defined = <T extends object>(texts: T | undefined) =>
  Object.fromEntries(
    Object.entries(texts ?? {}).filter(([, text]) => text !== undefined),
  ) as Partial<T>;

const isList = (steps: unknown): steps is readonly string[] => Array.isArray(steps);

/** Nom affiché d'une boisson. */
export function drinkName(drink: Drink, texts: LoaderTexts): string {
  return texts.drinks[drink.id] ?? drink.name;
}

/**
 * Message « prêt » : `{drink}` reçoit le nom en minuscule quand c'est un nom fourni par le paquet
 * (« Votre cappuccino est prêt ! »), tel quel pour un nom personnalisé (marques, majuscules voulues).
 */
export function readyText(drink: Drink, texts: LoaderTexts, builtIn: boolean): string {
  const name = drinkName(drink, texts);
  return texts.ready.replaceAll("{drink}", builtIn ? name.toLowerCase() : name);
}

/** Texte de l'étape en cours, d'après ce qui coule dans le verre (progression 0-1). */
export function stepLabel(
  drink: Drink,
  progress: number,
  steps: LoaderTexts["steps"] = fr.steps,
): string {
  if (isList(steps)) {
    if (steps.length === 0) return "";
    return steps[Math.min(steps.length - 1, Math.floor(progress * steps.length))] as string;
  }
  const hasCoffee = drink.layers.some((l) => l.kind === "coffee");
  if (progress < 0.04) return hasCoffee ? steps.grinding : steps.preparingChocolate;
  const layer = pouringLayer(drink, progress) ?? drink.layers[drink.layers.length - 1];
  const previous = layer ? drink.layers[drink.layers.indexOf(layer) - 1] : undefined;
  switch (layer?.kind) {
    case "coffee":
      return previous?.kind === "milk" ? steps.espressoThroughMilk : steps.espresso;
    case "crema":
      return steps.crema;
    case "milk":
      return steps.milk;
    case "foam":
      return steps.foam;
    case "chocolate":
      return steps.chocolate;
    default:
      return steps.other;
  }
}
