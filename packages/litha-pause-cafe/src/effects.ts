import { svgEl } from "./dom";
import type { Layer } from "./drinks";
import { LAYER_COLOR } from "./liquid";
import { GLASS, SCREEN, TRAY } from "./machine";

/**
 * Animations ponctuelles (Web Animations API) : sucre, éclaboussure, gouttes.
 * Chaque élément créé se retire de lui-même à la fin de son animation.
 */

/** Ce dont le sucre a besoin pour tomber dans le verre. */
export interface SugarScene {
  /** Calque devant le verre (le morceau saute par-dessus la paroi). */
  front: SVGGElement;
  /** Calque derrière la paroi avant, découpé par l'ouverture du verre (le morceau plonge). */
  inside: SVGGElement;
  /** Calque des effets, découpé par l'intérieur du verre. */
  fx: SVGGElement;
  /** La préparation continue (sinon on abandonne l'animation). */
  brewing(): boolean;
  /** Surface actuelle du liquide (elle monte pendant la chute). */
  surface(): { y: number; kind: Layer["kind"] };
  /** Le morceau touche le liquide. */
  splashed(): void;
}

/** Hauteur d'apparition du morceau, à côté du bec. */
const SUGAR_START_Y = 213.5;
const SCREEN_SUGAR_Y = SCREEN.cy + 33;

/** Le morceau correspondant pulse sur l'écran de la machine. */
export function pulseScreenSugar(icon: SVGUseElement | undefined): void {
  if (!icon?.animate) return;
  icon.style.transformOrigin = `${Number(icon.getAttribute("x")) + 5}px ${SCREEN_SUGAR_Y + 5.5}px`;
  icon.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }],
    { duration: 500, easing: "ease-out" },
  );
}

/**
 * Un morceau de sucre (le `n`-ième, à partir de 1) : il apparaît à côté du bec, saute au-dessus de
 * l'ouverture du verre (devant le verre), tombe dedans (derrière la paroi avant), éclabousse et coule.
 */
export function dropSugar(scene: SugarScene, n: number): void {
  const side = n % 2 === 1 ? -1 : 1; // un coup à gauche, un coup à droite
  const x = GLASS.cx + side * 38;
  const landX = GLASS.cx + side * 11;
  const y = SUGAR_START_Y;
  const cube = svgEl("g", { class: "sugar-cube" });
  cube.append(svgEl("use", { href: "#sugar", x: x - 7, y: y - 7.5, width: 14, height: 15 }));
  cube.style.transformOrigin = `${x}px ${y}px`;
  if (typeof cube.animate !== "function") return;
  scene.front.append(cube);

  const dx = landX - x;
  const aboveY = GLASS.top - 12 - y;
  // même liste de transformations à chaque image clé : l'interpolation reste correcte
  const at = (ty: number, deg: number) =>
    `translate(${dx}px, ${ty}px) scale(1) rotate(${side * deg}deg)`;

  cube.animate(
    [
      { transform: "translate(0, 0) scale(0) rotate(0deg)" },
      { transform: "translate(0, 0) scale(1.15) rotate(0deg)", offset: 0.25 },
      {
        transform: `translate(${dx * 0.45}px, -12px) scale(1) rotate(${side * -15}deg)`,
        offset: 0.55,
        easing: "cubic-bezier(0.4, 0, 1, 1)",
      },
      { transform: at(aboveY, -30) },
    ],
    { duration: 700, fill: "forwards" },
  ).onfinish = () => {
    if (!scene.brewing()) return cube.remove();
    scene.inside.append(cube);
    const hitY = scene.surface().y - y;
    cube.animate([{ transform: at(aboveY, -30) }, { transform: at(hitY, -38) }], {
      duration: 140 + (hitY - aboveY) * 3,
      easing: "cubic-bezier(0.5, 0, 1, 1)",
      fill: "forwards",
    }).onfinish = () => {
      splash(scene, landX);
      cube.animate(
        [
          { transform: at(hitY, -38), opacity: 1 },
          { transform: at(hitY + 8, -46), opacity: 0 },
        ],
        { duration: 260, easing: "ease-in", fill: "forwards" },
      ).onfinish = () => cube.remove();
    };
  };
}

/** Éclaboussure : gouttes projetées qui retombent vers le centre du verre, et deux ondes. */
function splash(scene: SugarScene, x: number): void {
  if (!scene.brewing()) return;
  scene.splashed();
  const { y, kind } = scene.surface();
  const color =
    kind === "coffee" || kind === "chocolate" ? "var(--litha-crema)" : LAYER_COLOR[kind];
  const inward = x < GLASS.cx ? 1 : -1;
  for (const [vx, vy, r] of [
    [-6, -12, 1.7],
    [-2, -17, 1.3],
    [3, -19, 1.2],
    [7, -14, 1.8],
  ] as const) {
    const drop = svgEl("circle", { cx: x, cy: y, r, class: "splash", fill: color });
    scene.fx.append(drop);
    const dx = vx + inward * 3;
    drop.animate(
      [
        { transform: "translate(0, 0)", opacity: 1 },
        {
          transform: `translate(${dx * 0.5}px, ${vy}px)`,
          opacity: 1,
          offset: 0.5,
          easing: "ease-in",
        },
        { transform: `translate(${dx}px, 0)`, opacity: 0.6 },
      ],
      { duration: 560, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => drop.remove();
  }
  for (const delay of [0, 160]) {
    const ring = svgEl("ellipse", { cx: x, cy: y, rx: 3, ry: 1, class: "ripple" });
    ring.style.transformBox = "fill-box";
    ring.style.transformOrigin = "center";
    scene.fx.append(ring);
    ring.animate(
      [
        { transform: "scale(1)", opacity: 0.95 },
        { transform: "scale(4, 2)", opacity: 0 },
      ],
      { duration: 700, delay, easing: "ease-out", fill: "backwards" },
    ).onfinish = () => ring.remove();
  }
}

/** Une goutte tombe du bord de l'égouttoir et s'écrase. */
export function drip(container: SVGGElement, color: string): void {
  const d = svgEl("circle", { cx: TRAY.left + 2, cy: TRAY.top + 7, r: 1.7, class: "drip" });
  if (typeof d.animate !== "function") return;
  d.style.fill = color;
  container.append(d);
  d.animate(
    [
      { transform: "translateY(0) scale(0.6)", opacity: 1 },
      { transform: "translateY(22px) scale(1, 1.3)", opacity: 1, offset: 0.85 },
      { transform: "translateY(24px) scale(1.8, 0.4)", opacity: 0 },
    ],
    { duration: 520, easing: "cubic-bezier(0.5, 0, 1, 0.6)", fill: "forwards" },
  ).onfinish = () => d.remove();
}
