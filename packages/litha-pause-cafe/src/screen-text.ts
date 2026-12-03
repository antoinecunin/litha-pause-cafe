import { SVG_NS } from "./dom";

/**
 * Textes de l'écran rond de la machine. Un texte SVG ne passe pas à la ligne : on réduit la police
 * pour qu'il tienne, et le nom de la boisson passe sur deux lignes s'il deviendrait illisible.
 * Mesure seulement quand le texte change (`data-fitted`), et tant que la fenêtre est fermée
 * (rien n'est mesurable) on réessaie au dessin suivant.
 */

const NAME_SIZE = 13;
const NAME_WIDTH = 84;
/** En dessous de cette taille sur une ligne, on passe sur deux lignes. */
const NAME_MIN_ONE_LINE = 10;
const TWO_LINES_SIZE = 10.5;
const TWO_LINES_WIDTH = 86;
const MIN_SIZE = 5;

/** Écrit `text` dans `el` et réduit sa police s'il dépasse `maxWidth` (unités SVG). */
export function fitText(el: SVGTextElement, text: string, size: number, maxWidth: number): void {
  if (el.dataset.fitted === text) return;
  // le cache ne vaut que pour le texte affiché : on l'oublie dès que le texte change
  delete el.dataset.fitted;
  if (el.textContent !== text) el.textContent = text;
  el.style.fontSize = `${size}px`;
  if (typeof el.getComputedTextLength !== "function") return;
  const width = el.getComputedTextLength();
  if (width === 0) return;
  el.dataset.fitted = text;
  if (width > maxWidth) el.style.fontSize = `${shrink(size, maxWidth, width)}px`;
}

/** Nom de la boisson : une ligne, réduite si besoin, ou deux lignes (« Espresso double origine »). */
export function fitName(el: SVGTextElement, text: string): void {
  if (el.dataset.fitted === text) return;
  fitText(el, text, NAME_SIZE, NAME_WIDTH);
  if (el.dataset.fitted !== text || Number.parseFloat(el.style.fontSize) >= NAME_MIN_ONE_LINE)
    return;
  const lines = splitInTwo(text);
  if (!lines) return;
  const x = el.getAttribute("x") ?? "0";
  const y = Number(el.getAttribute("y"));
  const spans = lines.map((line, i) => {
    const span = document.createElementNS(SVG_NS, "tspan");
    span.setAttribute("x", x);
    span.setAttribute("y", String(y + (i === 0 ? -8 : 4)));
    span.textContent = line;
    return span;
  });
  el.replaceChildren(...spans);
  el.style.fontSize = `${TWO_LINES_SIZE}px`;
  const widest = Math.max(...spans.map((s) => s.getComputedTextLength()));
  if (widest > TWO_LINES_WIDTH)
    el.style.fontSize = `${shrink(TWO_LINES_SIZE, TWO_LINES_WIDTH, widest)}px`;
}

/** Coupe à l'espace le plus proche du milieu ; `undefined` pour un seul mot. */
export function splitInTwo(text: string): [string, string] | undefined {
  const words = text.split(" ");
  if (words.length < 2) return undefined;
  const half = text.length / 2;
  let best = 1;
  for (let i = 2; i < words.length; i++) {
    const at = (n: number) => words.slice(0, n).join(" ").length;
    if (Math.abs(at(i) - half) < Math.abs(at(best) - half)) best = i;
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

const shrink = (size: number, maxWidth: number, width: number) =>
  Math.max(MIN_SIZE, (size * maxWidth) / width).toFixed(2);
