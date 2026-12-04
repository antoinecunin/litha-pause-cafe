import { LithaPauseCafe, type Results, type Task } from "./element";
import type { TextsOverride } from "./texts";

export type { LithaEventMap, LoaderState, Task } from "./element";
export type { CoffeeSteps, LoaderTexts, Locale, TextsOverride } from "./texts";
export { LOCALES, TIPS } from "./texts";
export { LithaPauseCafe };

export const TAG_NAME = "litha-pause-cafe";

/** Enregistre le custom element (appelé automatiquement à l'import, sans effet côté serveur). */
export function defineLithaPauseCafe(tagName: string = TAG_NAME): void {
  if (typeof customElements === "undefined" || customElements.get(tagName)) return;
  customElements.define(tagName, class extends LithaPauseCafe {});
}

defineLithaPauseCafe();

export interface BrewOptions {
  /** Langue : `fr` ou `en` (défaut : celle de la page, sinon français). */
  lang?: string;
  /** Remplace n'importe quel texte (étapes, boutons, noms des boissons, anecdotes…). */
  texts?: TextsOverride;
  label?: string;
  readyLabel?: string;
  actionLabel?: string;
  /** Texte affiché si la tâche échoue (le verre se renverse). */
  errorLabel?: string;
  /** Boisson : ristretto, espresso, lungo, cappuccino, latte-macchiato, chocolat, ou random. */
  drink?: string;
  /** Nombre de sucres (0-3). */
  sugar?: number;
  /** Thème visuel : `noel` (neige, bonnet, nuit d'hiver). */
  theme?: "noel";
  /** Messages affichés pendant l'attente (défaut : humour et anecdotes Litha), `false` pour aucun. */
  tips?: readonly string[] | false;
  /** Ambiance sonore (désactivée par défaut), avec un bouton pour la couper. */
  sound?: boolean;
  /** Délai (ms) avant de proposer « Annuler » (tâche passée sous forme de fonction). Défaut : 8000. */
  cancelAfter?: number;
  /** Désactive « Réessayer » après une erreur. */
  noRetry?: boolean;
  /** Fermeture automatique (ms) une fois le café prêt. Par défaut : bouton « Déguster ». */
  autoClose?: number;
  /** Élément parent (par défaut `document.body`). */
  container?: HTMLElement;
  /** Styles appliqués à l'élément, ex. `{ "--litha-accent": "#0a7" }`. */
  style?: Record<string, string>;
}

/**
 * Raccourci : crée un loader, l'affiche pendant la/les tâche(s), puis le retire du DOM une fois fermé.
 *
 * @example
 * const data = await brew(fetch("/api").then((r) => r.json()));
 * const [a, b] = await brew([loadA(), loadB()]); // progression réelle : 0 %, 50 %, 100 %
 * // fonction : « Réessayer » en cas d'erreur, « Annuler » si l'attente s'éternise
 * const menu = await brew((signal) => fetch("/api/menu", { signal }).then((r) => r.json()));
 * // progression réelle d'une seule tâche
 * await brew((signal, report) => upload(file, { signal, onProgress: (p) => report(p) }));
 */
export function brew<T>(task: Task<T>, options?: BrewOptions): Promise<T>;
export function brew<T extends readonly Promise<unknown>[] | []>(
  tasks: T,
  options?: BrewOptions,
): Promise<Results<T>>;
export async function brew<T>(
  input: Task<T> | readonly Promise<T>[],
  options: BrewOptions = {},
): Promise<T | T[]> {
  const el = document.createElement(TAG_NAME) as LithaPauseCafe;
  if (options.lang) el.setAttribute("lang", options.lang);
  if (options.texts) el.texts = options.texts;
  if (options.label) el.setAttribute("label", options.label);
  if (options.readyLabel) el.setAttribute("ready-label", options.readyLabel);
  if (options.actionLabel) el.setAttribute("action-label", options.actionLabel);
  if (options.errorLabel) el.setAttribute("error-label", options.errorLabel);
  if (options.drink) el.setAttribute("drink", options.drink);
  if (options.sugar) el.setAttribute("sugar", String(options.sugar));
  if (options.theme) el.setAttribute("theme", options.theme);
  if (options.sound) el.setAttribute("sound", "");
  if (options.autoClose !== undefined) el.setAttribute("auto-close", String(options.autoClose));
  if (options.tips === false) el.setAttribute("no-tips", "");
  else if (options.tips) el.tips = options.tips;
  if (options.cancelAfter !== undefined)
    el.setAttribute("cancel-after", String(options.cancelAfter));
  if (options.noRetry) el.setAttribute("no-retry", "");
  for (const [k, v] of Object.entries(options.style ?? {})) el.style.setProperty(k, v);
  el.addEventListener("litha-close", () => el.remove(), { once: true });
  (options.container ?? document.body).append(el);
  return Array.isArray(input)
    ? el.track(input as readonly Promise<T>[])
    : el.track(input as Task<T>);
}

declare global {
  interface HTMLElementTagNameMap {
    "litha-pause-cafe": LithaPauseCafe;
  }
  interface HTMLElementEventMap {
    "litha-open": CustomEvent<void>;
    "litha-progress": CustomEvent<{ progress: number }>;
    "litha-ready": CustomEvent<void>;
    "litha-spill": CustomEvent<void>;
    "litha-retry": CustomEvent<void>;
    "litha-cancel": CustomEvent<void>;
    "litha-close": CustomEvent<void>;
  }
}
