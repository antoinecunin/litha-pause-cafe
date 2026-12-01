import { describe, expect, it } from "vitest";
import { findDrink, totalAmount } from "../src/drinks";
import { areaBelow, type Point, rotate } from "../src/geometry";
import {
  CAPACITY,
  liquidBands,
  SPILL_SETTLED_MS,
  Spill,
  spillAngle,
  volumeOf,
} from "../src/liquid";
import { GLASS, GLASS_POLY, PIVOT } from "../src/machine";
import { SIM_MAX, simulatedProgress } from "../src/progress";
import { fitText, splitInTwo } from "../src/screen-text";

describe("liquide", () => {
  const cappuccino = findDrink("cappuccino");

  it("empile les couches de bas en haut, sans trou", () => {
    const { bands, surfaceY, surfaceKind } = liquidBands(cappuccino, volumeOf(cappuccino, 1), 0);
    expect(bands.map((b) => b.kind)).toEqual(cappuccino.layers.map((l) => l.kind));
    for (let i = 1; i < bands.length; i++) expect(bands[i]?.bottom).toBe(bands[i - 1]?.top);
    expect(bands[0]?.bottom).toBeCloseTo(GLASS.bottom);
    expect(surfaceY).toBe(bands.at(-1)?.top);
    expect(surfaceKind).toBe("foam");
  });

  it("un verre à moitié plein n'a que les premières couches", () => {
    const { bands } = liquidBands(cappuccino, volumeOf(cappuccino, 0.3), 0);
    expect(bands.length).toBeLessThan(cappuccino.layers.length);
  });

  it("un verre vide n'a aucune couche", () => {
    expect(liquidBands(cappuccino, 0, 0).bands).toEqual([]);
  });

  it("un verre plein ne dépasse pas sa contenance", () => {
    expect(volumeOf(cappuccino, 1)).toBeLessThanOrEqual(CAPACITY);
    expect(totalAmount(cappuccino)).toBeLessThanOrEqual(1);
  });
});

describe("renversement", () => {
  it("le verre vacille, bascule, rebondit puis reste couché", () => {
    expect(spillAngle(0)).toBeCloseTo(0);
    expect(spillAngle(105)).toBeLessThan(0);
    expect(spillAngle(900)).toBe(-90);
    expect(spillAngle(5000)).toBe(-90);
  });

  it("le verre se vide, la flaque s'étale, quelques gouttes tombent, puis tout se fige", () => {
    const spill = new Spill(CAPACITY * 0.8, 0);
    let drips = 0;
    let lastRx = 0;
    let emptyAt: number | undefined;
    for (let t = 16; t <= SPILL_SETTLED_MS + 100; t += 16) {
      const frame = spill.step(t);
      if (frame.drip) drips += 1;
      if (frame.puddle) {
        expect(frame.puddle.rx).toBeGreaterThanOrEqual(lastRx);
        lastRx = frame.puddle.rx;
      }
      if (frame.empty && emptyAt === undefined) emptyAt = t;
    }
    expect(spill.volume).toBeLessThan(0.5);
    expect(emptyAt).toBeDefined();
    expect(lastRx).toBeGreaterThan(10);
    expect(drips).toBeLessThanOrEqual(3);
    expect(spill.settled(SPILL_SETTLED_MS + 100)).toBe(true);
    expect(spill.settled(1000)).toBe(false);
  });
});

it("la flaque n'a jamais de valeur invalide, même pour un écoulement infime", () => {
  // volume qui dépasse d'un rien la contenance du verre incliné au premier vacillement
  const t = 105;
  const poly = GLASS_POLY.map((p) => rotate(p, spillAngle(t), PIVOT));
  const lipY = Math.max((poly[0] as Point)[1], (poly[1] as Point)[1]);
  const spill = new Spill(areaBelow(poly, lipY) + 0.005, 0);
  const { puddle } = spill.step(t);
  if (puddle) {
    expect(Number.isFinite(puddle.cx)).toBe(true);
    expect(puddle.rx).toBeGreaterThanOrEqual(0);
  }
});

describe("textes de l'écran", () => {
  const text = () => document.createElementNS("http://www.w3.org/2000/svg", "text");
  const measured = (el: SVGTextElement, width: () => number) => {
    el.getComputedTextLength = width;
    return el;
  };

  it("réécrit un texte même s'il avait été mesuré avant une écriture invisible", () => {
    let visible = true;
    const el = measured(text(), () => (visible ? 40 : 0));
    fitText(el, "Prêt", 17, 76);
    visible = false; // fenêtre fermée : rien n'est mesurable
    fitText(el, "0 %", 17, 76);
    visible = true;
    fitText(el, "Prêt", 17, 76);
    expect(el.textContent).toBe("Prêt");
  });

  it("réduit la police d'un texte trop large", () => {
    const el = measured(text(), () => 152);
    fitText(el, "Très long", 17, 76);
    expect(Number.parseFloat(el.style.fontSize)).toBeCloseTo(8.5);
  });
});

describe("progression simulée", () => {
  it("fait la moitié du chemin en 3 s, ralentit sans s'arrêter et plafonne", () => {
    expect(simulatedProgress(0, 3000)).toBeCloseTo(50);
    expect(simulatedProgress(0, 27_000)).toBeCloseTo(90);
    expect(simulatedProgress(0, 60_000)).toBeGreaterThan(simulatedProgress(0, 30_000));
    expect(simulatedProgress(0, 10_000_000)).toBe(SIM_MAX);
  });

  it("repart de la progression déjà atteinte", () => {
    expect(simulatedProgress(40, 0)).toBe(40);
    expect(simulatedProgress(40, 3000)).toBeCloseTo(70);
  });
});

describe("noms sur l'écran", () => {
  it("coupe à l'espace le plus proche du milieu", () => {
    expect(splitInTwo("Espresso double origine Éthiopie")).toEqual([
      "Espresso double",
      "origine Éthiopie",
    ]);
    expect(splitInTwo("Cappuccino vanille")).toEqual(["Cappuccino", "vanille"]);
  });

  it("ne coupe pas un mot seul", () => {
    expect(splitInTwo("Supercalifragilisticexpialidocious")).toBeUndefined();
  });
});
