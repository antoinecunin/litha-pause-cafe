/** Une couche de liquide : sa couleur et sa hauteur (fraction de la hauteur du verre). */
export interface Layer {
  kind: "coffee" | "milk" | "foam" | "crema" | "chocolate";
  amount: number;
}

export interface Drink {
  id: string;
  name: string;
  /** Couches du bas vers le haut, versées dans cet ordre. */
  layers: Layer[];
  /**
   * Finition visible sur le dessus une fois prête :
   * marbrures de la crema (cafés noirs), cœur en latte art (cappuccino),
   * tache d'espresso dans la mousse (latte macchiato = lait « taché »), cacao saupoudré (chocolat).
   */
  art: "tiger" | "heart" | "spot" | "cocoa";
}

export const DRINKS: readonly Drink[] = [
  {
    id: "ristretto",
    name: "Ristretto",
    layers: [
      { kind: "coffee", amount: 0.26 },
      { kind: "crema", amount: 0.06 },
    ],
    art: "tiger",
  },
  {
    id: "espresso",
    name: "Espresso",
    layers: [
      { kind: "coffee", amount: 0.42 },
      { kind: "crema", amount: 0.07 },
    ],
    art: "tiger",
  },
  {
    id: "lungo",
    name: "Lungo",
    layers: [
      { kind: "coffee", amount: 0.7 },
      { kind: "crema", amount: 0.06 },
    ],
    art: "tiger",
  },
  {
    id: "cappuccino",
    name: "Cappuccino",
    layers: [
      { kind: "coffee", amount: 0.3 },
      { kind: "milk", amount: 0.3 },
      { kind: "foam", amount: 0.26 },
    ],
    art: "heart",
  },
  {
    id: "latte-macchiato",
    name: "Latte macchiato",
    layers: [
      { kind: "milk", amount: 0.42 },
      { kind: "coffee", amount: 0.22 },
      { kind: "foam", amount: 0.24 },
    ],
    art: "spot",
  },
  {
    id: "chocolat",
    name: "Chocolat chaud",
    layers: [
      { kind: "chocolate", amount: 0.7 },
      { kind: "foam", amount: 0.12 },
    ],
    art: "cocoa",
  },
];

export const findDrink = (id: string | null): Drink =>
  DRINKS.find((d) => d.id === id) ?? (DRINKS[1] as Drink);

export const totalAmount = (drink: Drink) => drink.layers.reduce((s, l) => s + l.amount, 0);

/** Couche en train d'être versée pour une progression 0-1 (null si terminé). */
export function pouringLayer(drink: Drink, progress: number): Layer | null {
  let remaining = progress * totalAmount(drink);
  for (const layer of drink.layers) {
    if (remaining < layer.amount - 1e-6) return layer;
    remaining -= layer.amount;
  }
  return null;
}
