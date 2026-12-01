import { type Drink, pouringLayer } from "./drinks";

/**
 * Anecdotes affichées pendant les attentes longues. Elles viennent de la présentation de
 * Litha Espresso Chartres (sujet du défi) et de son site : rien d'inventé.
 */
export const TIPS: readonly string[] = [
  "Litha torréfie ses cafés avec des granulés de bois.",
  "Les cafés Litha traversent l'océan à bord d'un voilier-cargo.",
  "Les producteurs de café sont rémunérés équitablement.",
  "Les emballages des cafés Litha sont biosourcés.",
  "Litha Espresso Chartres accompagne les entreprises d'Eure-et-Loir depuis 2021.",
  "Chez Litha, les capsules sont compostables.",
];

/** Texte de l'étape en cours, d'après ce qui coule dans le verre (progression 0-1). */
export function stepLabel(drink: Drink, progress: number): string {
  const hasCoffee = drink.layers.some((l) => l.kind === "coffee");
  if (progress < 0.04) return hasCoffee ? "Mouture des grains…" : "Préparation du chocolat…";
  const layer = pouringLayer(drink, progress) ?? drink.layers[drink.layers.length - 1];
  const previous = layer ? drink.layers[drink.layers.indexOf(layer) - 1] : undefined;
  switch (layer?.kind) {
    case "coffee":
      return previous?.kind === "milk"
        ? "L'espresso traverse le lait…"
        : "Extraction de l'espresso…";
    case "crema":
      return "La crema se forme…";
    case "milk":
      return "Le lait chaud coule…";
    case "foam":
      return "Moussage du lait…";
    case "chocolate":
      return "Le chocolat chaud coule…";
    default:
      return "Préparation…";
  }
}
