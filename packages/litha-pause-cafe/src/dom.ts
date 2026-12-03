/** Petits utilitaires DOM et temps, sans état. */

export const SVG_NS = "http://www.w3.org/2000/svg";

/** Crée un élément SVG avec ses attributs. */
export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n));

export const prefersReducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Animations image par image possibles (navigateur, mouvement non réduit). */
export const canAnimate = () =>
  typeof requestAnimationFrame === "function" && !prefersReducedMotion();
