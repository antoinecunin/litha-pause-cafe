import type { Drink } from "./drinks";

/** Finition visible sur le dessus d'une boisson prête. */
export type ArtKind = Drink["art"] | "marshmallow";

/**
 * Dessins des finitions, en coordonnées locales centrées sur la surface du liquide
 * (ellipse d'environ 22 × 2,6 : on voit la surface presque de profil).
 * Classes : `stroke` (tracé progressif), `grow` (apparition), `fall` (saupoudrage).
 */
export const ART: Record<ArtKind, string> = {
  // marbrures de la crema
  tiger:
    '<path class="stroke tiger" d="M-17 -0.6 Q-9 -1.8 -2 -0.5 T14 -0.4"/>' +
    '<path class="stroke tiger" d="M-12 1.1 Q-4 0 4 1.2 T17 0.6"/>',
  // disque de crema bordé de mousse blanche, cœur de lait versé dedans
  heart:
    '<ellipse class="crema-disc grow" rx="19" ry="2.3"/>' +
    '<g transform="scale(1 0.24)"><path class="heart grow" d="M0 5 C-11 -3 -7 -11 0 -5 C7 -11 11 -3 0 5 Z"/></g>',
  // latte macchiato : lait « taché » d'espresso
  spot: '<ellipse class="spot grow" rx="8" ry="2.1"/>',
  // cacao saupoudré, réparti en spirale
  cocoa: Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 22);
    return `<circle class="cocoa fall" cx="${(Math.cos(a) * r * 19).toFixed(1)}" cy="${(Math.sin(a) * r * 2.1).toFixed(1)}" r="${0.55 + (i % 3) * 0.2}" style="--i:${i}"/>`;
  }).join(""),
  // thème de Noël : guimauves sur le chocolat
  marshmallow: (
    [
      [-11, -0.6, "#fff"],
      [-3, 0.8, "#f9c9d4"],
      [5, -0.9, "#fff"],
      [12, 0.5, "#f9c9d4"],
    ] as const
  )
    .map(
      ([x, y, color], i) =>
        `<rect class="marshmallow fall" x="${x - 2.6}" y="${y - 2.4}" width="5.2" height="4" rx="1.3" fill="${color}" style="--i:${i * 4}"/>`,
    )
    .join(""),
};

/** Finition à afficher : les guimauves remplacent le cacao en thème Noël. */
export const artFor = (drink: Drink, theme: string | null): ArtKind =>
  drink.art === "cocoa" && theme === "noel" ? "marshmallow" : drink.art;
