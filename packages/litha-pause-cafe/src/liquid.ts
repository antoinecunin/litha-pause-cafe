import { type Drink, type Layer, totalAmount } from "./drinks";
import { areaBelow, levelFor, type Point, rotate } from "./geometry";
import { GLASS, GLASS_POLY, PIVOT, TRAY } from "./machine";

/**
 * Physique du liquide, sans DOM : le verre peut pivoter, la surface reste horizontale.
 * Les volumes sont des aires (unités SVG²) de l'intérieur du verre.
 */

const UPRIGHT = GLASS_POLY as unknown as readonly Point[];
const GLASS_HEIGHT = GLASS.bottom - GLASS.top;
/** Volume du verre plein. */
export const CAPACITY = areaBelow(UPRIGHT, GLASS.top);
/** Débit maximal quand le verre se vide (volume par ms). */
const SPILL_RATE = CAPACITY / 650;
/** Après ce délai, le renversement est figé (bascule, flaque et gouttes terminées). */
export const SPILL_SETTLED_MS = 2500;
/** Volume en dessous duquel le verre est considéré vide. */
const EMPTY = 0.5;

export const LAYER_COLOR: Record<Layer["kind"], string> = {
  coffee: "var(--litha-coffee)",
  crema: "var(--litha-crema)",
  milk: "var(--litha-milk)",
  foam: "var(--litha-foam)",
  chocolate: "var(--litha-chocolate)",
};
/** Couleur du filet qui sort du bec (la crema et la mousse se forment dans le verre). */
export const STREAM_COLOR: Record<Layer["kind"], string> = {
  ...LAYER_COLOR,
  crema: "var(--litha-coffee)",
  foam: "var(--litha-milk)",
};

/** Volume occupé par une hauteur de liquide (fraction de la hauteur) dans le verre debout. */
const volumeOfHeight = (h: number) => areaBelow(UPRIGHT, GLASS.bottom - h * GLASS_HEIGHT);

/** Volume d'une boisson remplie à `fraction` (0-1). */
export const volumeOf = (drink: Drink, fraction: number) =>
  volumeOfHeight(fraction * totalAmount(drink));

/** Demi-largeur intérieure du verre debout à la hauteur `y`. */
export const halfWidthAt = (y: number) =>
  GLASS.halfBottom + ((GLASS.bottom - y) / GLASS_HEIGHT) * (GLASS.halfTop - GLASS.halfBottom);

/** Couche la plus abondante : couleur de la flaque et des gouttes. */
export const dominantKind = (drink: Drink): Layer["kind"] =>
  drink.layers.reduce((a, b) => (b.amount > a.amount ? b : a)).kind;

/** Intérieur du verre incliné de `angle` degrés autour du pivot. */
const tilted = (angle: number): readonly Point[] =>
  angle ? UPRIGHT.map((p) => rotate(p, angle, PIVOT)) : UPRIGHT;

export interface Band {
  kind: Layer["kind"];
  /** Bornes verticales (y SVG, en coordonnées « monde »). */
  top: number;
  bottom: number;
}

/**
 * Couches visibles pour un volume donné et un verre incliné : chaque couche est une bande
 * horizontale (la surface reste à plat même quand le verre pivote).
 */
export function liquidBands(drink: Drink, volume: number, angle: number) {
  const poly = tilted(angle);
  const bands: Band[] = [];
  let bottom = Math.max(...poly.map((p) => p[1]));
  let surfaceY = bottom;
  let surfaceKind: Layer["kind"] = drink.layers[0]?.kind ?? "coffee";
  let height = 0;
  for (const layer of drink.layers) {
    const from = volumeOfHeight(height);
    height += layer.amount;
    const to = Math.min(volume, volumeOfHeight(height));
    if (to <= from) break;
    const top = levelFor(poly, to);
    bands.push({ kind: layer.kind, top, bottom });
    surfaceKind = layer.kind;
    bottom = top;
    surfaceY = top;
  }
  return { bands, surfaceY, surfaceKind };
}

/** Angle du verre (degrés) au temps t (ms) après le début du renversement. */
export function spillAngle(t: number): number {
  if (t < 420) return -5 * Math.abs(Math.sin((t / 210) * Math.PI)); // il vacille deux fois
  if (t < 900) return -90 * ((t - 420) / 480) ** 2; // il bascule
  if (t < 1150) return -90 + 7 * Math.sin(((t - 900) / 250) * Math.PI); // petit rebond
  return -90;
}

/** Ce qu'il faut dessiner à une étape du renversement. */
export interface SpillFrame {
  angle: number;
  /** Chemin du filet entre le bord du verre et l'égouttoir ("" s'il ne coule plus). */
  stream: string;
  /** Épaisseur du filet, selon le débit. */
  streamWidth: number;
  /** Flaque sur l'égouttoir (centre et demi-largeur), absente tant que rien n'a coulé. */
  puddle: { cx: number; rx: number } | undefined;
  /** Une goutte tombe du bord de l'égouttoir à cette étape. */
  drip: boolean;
  /** Le verre est vide et couché. */
  empty: boolean;
}

/**
 * Renversement : le verre bascule ; le liquide au-dessus du bord le plus bas s'écoule (débit
 * limité), forme une flaque qui s'étale et, si elle déborde de l'égouttoir, quelques gouttes.
 */
export class Spill {
  readonly start: number;
  #last: number;
  /** Volume restant dans le verre. */
  volume: number;
  #spilled = 0;
  /** Abscisses extrêmes où le filet a touché l'égouttoir. */
  #left = Number.POSITIVE_INFINITY;
  #right = Number.NEGATIVE_INFINITY;
  #drips = 0;

  constructor(volume: number, now: number) {
    this.volume = volume;
    this.start = now;
    this.#last = now;
  }

  /** Le renversement n'a plus rien à animer. */
  settled(now: number): boolean {
    return now - this.start >= SPILL_SETTLED_MS && this.volume < EMPTY;
  }

  step(now: number): SpillFrame {
    const dt = Math.max(1, Math.min(50, now - this.#last));
    this.#last = now;
    const t = now - this.start;
    const angle = spillAngle(t);
    const poly = tilted(angle);
    const a = poly[0] as Point;
    const b = poly[1] as Point;
    const lip = a[1] > b[1] ? a : b; // bord le plus bas
    const capacity = areaBelow(poly, lip[1]);
    const flow = this.volume > capacity ? Math.min(this.volume - capacity, SPILL_RATE * dt) : 0;
    this.volume = Math.max(0, this.volume - flow);
    this.#spilled += flow;

    const landX = lip[0] - 5;
    let stream = "";
    if (flow > 0.01) {
      this.#left = Math.min(this.#left, landX);
      this.#right = Math.max(this.#right, landX);
      if (TRAY.top + 1 - lip[1] > 2)
        stream = `M${lip[0]} ${lip[1]} Q${lip[0] - 6} ${lip[1] + 3} ${landX} ${TRAY.top + 1}`;
    }

    let puddle: SpillFrame["puddle"];
    let drip = false;
    // flaque dès que le filet a touché l'égouttoir (avant, l'écoulement est imperceptible)
    if (this.#spilled > 0 && Number.isFinite(this.#left)) {
      const spread = 40 * Math.sqrt(this.#spilled / CAPACITY);
      const left = this.#left - 3 - spread;
      const right = this.#right + 3 + spread * 0.5;
      puddle = { cx: (left + right) / 2, rx: (right - left) / 2 };
      if (left < TRAY.left + 1 && this.#drips < 3 && t > 1100 + this.#drips * 380) {
        this.#drips += 1;
        drip = true;
      }
    }
    return {
      angle,
      stream,
      streamWidth: 1.4 + 2.6 * Math.min(1, flow / (SPILL_RATE * dt)),
      puddle,
      drip,
      empty: t > 1150 && this.volume < EMPTY,
    };
  }
}
