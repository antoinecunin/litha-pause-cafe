import { DRINKS, type Drink, findDrink, type Layer, pouringLayer, totalAmount } from "./drinks";
import { areaBelow, levelFor, type Point, rotate } from "./geometry";
import { GLASS, GLASS_POLY, machineSvg, PIVOT, RING_LENGTH, SCREEN, TRAY } from "./machine";

const SCREEN_SUGAR_Y = SCREEN.cy + 33;

import { styles } from "./styles";
import {
  drinkName,
  type LoaderTexts,
  localeFor,
  readyText,
  resolveTexts,
  stepLabel,
  type TextsOverride,
} from "./texts";

export type LoaderState = "closed" | "brewing" | "ready" | "serving" | "spilled";

export interface LithaEventMap {
  "litha-open": CustomEvent<void>;
  "litha-progress": CustomEvent<{ progress: number }>;
  "litha-ready": CustomEvent<void>;
  "litha-spill": CustomEvent<void>;
  "litha-retry": CustomEvent<void>;
  "litha-cancel": CustomEvent<void>;
  "litha-close": CustomEvent<void>;
}

/** Progression simulée (mode indéterminé) : tend vers ce plafond sans jamais l'atteindre. */
/**
 * Progression simulée (durée inconnue) : p = départ + reste × t / (t + SIM_HALF).
 * Moitié du chemin en 3 s, 90 % vers 27 s, 95 % vers 1 min : ralentit sans jamais s'arrêter,
 * et n'atteint jamais 100 % seule (plafond SIM_MAX).
 */
const SIM_HALF = 3000;
const SIM_STEP = 120;
const SIM_MAX = 99;
/** Durée après laquelle le renversement est figé (bascule, flaque et gouttes terminées). */
const SPILL_SETTLED = 2500;
/** Moments (fraction du remplissage) où tombent les sucres. */
const SUGAR_AT = [0.3, 0.52, 0.72];
const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Nom de la boisson sur l'écran : une ligne, réduite si besoin ; sur deux lignes si elle
 * deviendrait illisible (« Espresso double origine Éthiopie »).
 */
function fitName(el: SVGTextElement, text: string) {
  if (el.dataset.fitted === text) return;
  fitText(el, text, 13, 84);
  if (el.dataset.fitted !== text || Number.parseFloat(el.style.fontSize) >= 10) return;
  const words = text.split(" ");
  if (words.length < 2) return;
  // coupure à l'espace le plus proche du milieu
  let cut = 1;
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ").length;
    const best = words.slice(0, cut).join(" ").length;
    if (Math.abs(left - text.length / 2) < Math.abs(best - text.length / 2)) cut = i;
  }
  const x = el.getAttribute("x") ?? "0";
  const y = Number(el.getAttribute("y"));
  const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")].map((line, i) => {
    const span = document.createElementNS(SVG_NS, "tspan");
    span.setAttribute("x", x);
    span.setAttribute("y", String(y + (i === 0 ? -8 : 4)));
    span.textContent = line;
    return span;
  });
  el.replaceChildren(...lines);
  el.style.fontSize = "10.5px";
  const widest = Math.max(...lines.map((l) => l.getComputedTextLength()));
  if (widest > 86) el.style.fontSize = `${Math.max(5, (10.5 * 86) / widest).toFixed(2)}px`;
}

/**
 * Écrit un texte SVG (qui ne passe pas à la ligne) et réduit sa police s'il dépasse `maxWidth`
 * (unités SVG) : les noms longs restent dans l'écran rond. Mesure seulement quand le texte change.
 */
function fitText(el: SVGTextElement, text: string, size: number, maxWidth: number) {
  if (el.dataset.fitted === text) return;
  if (el.textContent !== text) el.textContent = text;
  el.style.fontSize = `${size}px`;
  if (typeof el.getComputedTextLength !== "function") return;
  // fenêtre encore fermée : rien n'est mesurable, on réessaiera au prochain dessin
  const width = el.getComputedTextLength();
  if (width === 0) return;
  el.dataset.fitted = text;
  if (width > maxWidth)
    el.style.fontSize = `${Math.max(5, (size * maxWidth) / width).toFixed(2)}px`;
}
/** Durée de la sortie « on vous tend le verre ». */
const SERVE_MS = 750;
const LEAVE_MS = 220;
/** Première anecdote après ce délai, puis une nouvelle à intervalle régulier. */
const TIP_DELAY = 3500;
const TIP_EVERY = 6500;
/** Délai par défaut avant de proposer d'annuler (les attentes de plus de ~10 s doivent être interruptibles). */
const CANCEL_AFTER = 8000;

/** Tâche suivie : promesse, ou fonction (relançable, reçoit un signal d'annulation). */
export type Task<T> = Promise<T> | ((signal: AbortSignal) => Promise<T>);

const UPRIGHT = GLASS_POLY as unknown as Point[];
const GLASS_HEIGHT = GLASS.bottom - GLASS.top;
const CAPACITY = areaBelow(UPRIGHT, GLASS.top);
/** Débit maximal quand le verre se vide (volume par ms). */
const SPILL_RATE = CAPACITY / 650;
/** Volume (aire) occupé par une hauteur de liquide dans le verre debout (fraction de la hauteur). */
const volumeOfHeight = (h: number) => areaBelow(UPRIGHT, GLASS.bottom - h * GLASS_HEIGHT);

/** Angle du verre (degrés) au temps t (ms) après le début du renversement. */
function spillAngle(t: number): number {
  if (t < 420) return -5 * Math.abs(Math.sin((t / 210) * Math.PI)); // il vacille deux fois
  if (t < 900) return -90 * ((t - 420) / 480) ** 2; // il bascule
  if (t < 1150) return -90 + 7 * Math.sin(((t - 900) / 250) * Math.PI); // petit rebond
  return -90;
}

const LAYER_COLOR: Record<Layer["kind"], string> = {
  coffee: "var(--litha-coffee)",
  crema: "var(--litha-crema)",
  milk: "var(--litha-milk)",
  foam: "var(--litha-foam)",
  chocolate: "var(--litha-chocolate)",
};
const STREAM_COLOR: Record<Layer["kind"], string> = {
  ...LAYER_COLOR,
  crema: "var(--litha-coffee)",
  foam: "var(--litha-milk)",
};

type ArtKind = Drink["art"] | "marshmallow";

/** Finitions, en coordonnées locales centrées sur la surface (rayon ≈ 22 × 2,6). */
const ART: Record<ArtKind, string> = {
  tiger:
    '<path class="stroke tiger" d="M-17 -0.6 Q-9 -1.8 -2 -0.5 T14 -0.4"/>' +
    '<path class="stroke tiger" d="M-12 1.1 Q-4 0 4 1.2 T17 0.6"/>',
  // vu de dessus : disque de crema bordé de mousse blanche, cœur de lait versé dedans
  heart:
    '<ellipse class="crema-disc grow" rx="19" ry="2.3"/>' +
    '<g transform="scale(1 0.24)"><path class="heart grow" d="M0 5 C-11 -3 -7 -11 0 -5 C7 -11 11 -3 0 5 Z"/></g>',
  spot: '<ellipse class="spot grow" rx="8" ry="2.1"/>',
  cocoa: Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4;
    const r = Math.sqrt((i + 0.5) / 22);
    return `<circle class="cocoa fall" cx="${(Math.cos(a) * r * 19).toFixed(1)}" cy="${(Math.sin(a) * r * 2.1).toFixed(1)}" r="${0.55 + (i % 3) * 0.2}" style="--i:${i}"/>`;
  }).join(""),
  marshmallow: [
    [-11, -0.6, "#fff"],
    [-3, 0.8, "#f9c9d4"],
    [5, -0.9, "#fff"],
    [12, 0.5, "#f9c9d4"],
  ]
    .map(
      ([x, y, c], i) =>
        `<rect class="marshmallow fall" x="${Number(x) - 2.6}" y="${Number(y) - 2.4}" width="5.2" height="4" rx="1.3" fill="${c}" style="--i:${i * 4}"/>`,
    )
    .join(""),
};

interface SpillState {
  start: number;
  last: number;
  /** Volume restant dans le verre et volume répandu. */
  volume: number;
  spilled: number;
  /** Abscisses extrêmes où le filet a touché l'égouttoir. */
  left: number;
  right: number;
  drips: number;
  done: () => void;
}

/** Couche la plus abondante : couleur de la flaque. */
const dominantKind = (drink: Drink): Layer["kind"] =>
  drink.layers.reduce((a, b) => (b.amount > a.amount ? b : a)).kind;

// Permet d'importer le module côté serveur (SSR) sans planter : HTMLElement n'y existe pas.
const Base: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const prefersReducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const halfWidthAt = (y: number) =>
  GLASS.halfBottom +
  ((GLASS.bottom - y) / (GLASS.bottom - GLASS.top)) * (GLASS.halfTop - GLASS.halfBottom);
const svgEl = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * `<litha-coffee-loader>` : fenêtre modale de chargement où une machine Litha Espresso prépare une boisson.
 *
 * Attributs : `open`, `progress` (0-100 ; absent = progression simulée), `drink` (id ou `random`),
 * `sugar` (0-3), `theme` (`noel`), `label`, `ready-label`, `error-label`, `action-label`,
 * `auto-close` (ms), `no-action`, `no-tips`, `no-retry`, `cancelable`, `cancel-after` (ms).
 */
export class LithaCoffeeLoader extends Base {
  static readonly observedAttributes = [
    "open",
    "progress",
    "drink",
    "label",
    "ready-label",
    "error-label",
    "action-label",
    "no-action",
    "sugar",
    "lang",
  ];

  #dialog!: HTMLDialogElement;
  #labelEl!: HTMLElement;
  #progressEl!: HTMLElement;
  #actionBtn!: HTMLButtonElement;
  #retryBtn!: HTMLButtonElement;
  #dismissBtn!: HTMLButtonElement;
  #cancelBtn!: HTMLButtonElement;
  #tipEl!: HTMLElement;
  #tipText!: HTMLElement;
  #cup!: SVGGElement;
  #svg!: SVGSVGElement;
  #liquid!: SVGGElement;
  #glassGroup!: SVGGElement;
  #glassClip!: SVGPathElement;
  #spillStream!: SVGPathElement;
  #puddle!: SVGEllipseElement;
  #drips!: SVGGElement;
  #fx!: SVGGElement;
  #screenSugar: SVGUseElement[] = [];
  #liquidClip!: SVGRectElement;
  #streams: SVGLineElement[] = [];
  #ring!: SVGCircleElement;
  #screenName!: SVGTextElement;
  #screenValue!: SVGTextElement;
  #cupFill!: SVGRectElement;
  #art!: SVGGElement;
  #sugarLayer!: SVGGElement;
  #sugarFront!: SVGGElement;

  /** Progression logique (cible). */
  #target = 0;
  /** Progression affichée (animée vers la cible). */
  #shown = 0;
  #drink: Drink = findDrink(null);
  #sugarDropped = 0;
  /** Surface du liquide (y SVG) et couche du dessus au dernier dessin. */
  #surfaceY: number = GLASS.bottom;
  #surfaceKind: Layer["kind"] = "coffee";
  /** Renversement en cours. */
  #spill: SpillState | undefined;
  #spillAngle = 0;
  #raf = 0;
  #simTimer: ReturnType<typeof setInterval> | undefined;
  #autoCloseTimer: ReturnType<typeof setTimeout> | undefined;
  #closing: Promise<void> | undefined;
  /** complete() appelé : on attend que le verre soit plein pour annoncer « prêt ». */
  #completing = false;
  #tipTimer: ReturnType<typeof setTimeout> | undefined;
  #tipIndex = 0;
  #customTips: readonly string[] | undefined;
  #textsOverride: TextsOverride | undefined;
  /** Textes résolus (langue + remplacements), recalculés quand l'une ou l'autre change. */
  #texts: LoaderTexts | undefined;
  #cancelTimer: ReturnType<typeof setTimeout> | undefined;
  #canCancel = false;
  #abort: AbortController | undefined;
  /** Après un renversement : choix « Réessayer » (true) ou « Fermer » (false). */
  #retryChoice: ((retry: boolean) => void) | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>${styles}</style>
      <dialog part="dialog" aria-labelledby="label">
        <div class="snow" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${5 + (i % 5)}s;--delay:-${((i * 1.3) % 6).toFixed(1)}s;--s:${2 + (i % 3)}px"></i>`).join("")}</div>
        <div class="stage" part="stage">
          ${machineSvg}
        </div>
        <div class="sr-only" role="progressbar" aria-labelledby="label" aria-valuemin="0" aria-valuemax="100"></div>
        <p id="label" part="label" class="label" aria-live="polite"></p>
        <div class="footer">
          <p class="tip" part="tip" hidden><span class="tip-title"></span> <span class="tip-text"></span></p>
          <div class="buttons">
            <button part="action" class="action" type="button" hidden></button>
            <button part="retry" class="action retry" type="button" hidden></button>
            <button part="dismiss" class="action secondary" type="button" hidden></button>
          </div>
        </div>
        <button part="cancel" class="cancel" type="button" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </dialog>`;
    const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
    this.#dialog = $("dialog");
    this.#labelEl = $(".label");
    this.#progressEl = $("[role=progressbar]");
    this.#actionBtn = $(".action");
    this.#retryBtn = $(".retry");
    this.#dismissBtn = $(".secondary");
    this.#cancelBtn = $(".cancel");
    this.#tipEl = $(".tip");
    this.#tipText = $(".tip-text");
    this.#cup = $(".cup");
    this.#svg = $("svg");
    this.#liquid = $(".liquid");
    this.#glassGroup = $(".glass-group");
    this.#glassClip = $(".glass-clip-path");
    this.#spillStream = $(".spill-stream");
    this.#puddle = $(".puddle");
    this.#drips = $(".drips");
    this.#fx = $(".fx");
    this.#screenSugar = [...root.querySelectorAll<SVGUseElement>(".screen-sugar use")];
    this.#liquidClip = $(".liquid-clip-rect");
    this.#streams = [...root.querySelectorAll<SVGLineElement>(".stream")];
    this.#ring = $(".ring");
    this.#screenName = $(".screen-name");
    this.#screenValue = $(".screen-value");
    this.#cupFill = $(".cup-fill");
    this.#art = $(".art");
    this.#sugarLayer = $(".sugar-layer");
    this.#sugarFront = $(".sugar-front");

    this.#actionBtn.addEventListener("click", () => void this.close());
    this.#retryBtn.addEventListener("click", () => this.#retryChoice?.(true));
    this.#dismissBtn.addEventListener("click", () => this.#retryChoice?.(false));
    this.#cancelBtn.addEventListener("click", () => this.cancel());
    // Échap : ferme une fois prêt, « Fermer » après un renversement, annule si l'annulation est proposée.
    // Jamais pendant le début du chargement.
    this.#dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.#dismiss(true);
    });
    // Clic sur le fond : comme Échap, sauf l'annulation (trop facile à déclencher par mégarde).
    this.#dialog.addEventListener("click", (e) => {
      if (e.target !== this.#dialog) return;
      const r = this.#dialog.getBoundingClientRect();
      const outside =
        e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) this.#dismiss(false);
    });
  }

  connectedCallback() {
    if (!this.hasAttribute("state")) this.setAttribute("state", "closed");
    this.#drink = this.#resolveDrink();
    this.#render();
    this.#paint();
    if (this.hasAttribute("open")) this.#openDialog();
  }

  disconnectedCallback() {
    this.#stopSimulation();
    this.#stopTimers();
    clearTimeout(this.#autoCloseTimer);
    if (this.#raf) cancelAnimationFrame(this.#raf);
    this.#raf = 0;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    if (oldValue === newValue) return;
    switch (name) {
      case "open":
        if (newValue !== null) this.#openDialog();
        else if (this.state !== "closed") void this.close();
        return;
      case "progress":
        this.#onProgressAttr();
        break;
      case "drink":
        this.#drink = this.#resolveDrink();
        this.#paint();
        break;
      case "sugar":
        this.#paint();
        break;
      case "lang":
        this.#textsChanged();
        return;
    }
    this.#render();
  }

  // ---------- API publique ----------

  get state(): LoaderState {
    return (this.getAttribute("state") as LoaderState | null) ?? "closed";
  }

  get open(): boolean {
    return this.hasAttribute("open");
  }
  set open(value: boolean) {
    this.toggleAttribute("open", value);
  }

  /** Progression réelle 0-100, ou `null` pour la progression simulée. */
  get progress(): number | null {
    const raw = this.getAttribute("progress");
    if (raw === null || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? clamp(n) : null;
  }
  set progress(value: number | null) {
    if (value === null) this.removeAttribute("progress");
    else this.setAttribute("progress", String(clamp(value)));
  }

  /** Niveau de remplissage visé (0-100). */
  get level(): number {
    return this.#target;
  }

  /** Boisson en cours de préparation. */
  get drink(): string {
    return this.#drink.id;
  }
  set drink(id: string) {
    this.setAttribute("drink", id);
  }

  /** Boissons disponibles. */
  static get drinks(): readonly { id: string; name: string }[] {
    return DRINKS.map(({ id, name }) => ({ id, name }));
  }

  /** Anecdotes affichées pendant l'attente (par défaut : celles de Litha). `[]` pour aucune. */
  get tips(): readonly string[] {
    return this.#customTips ?? this.texts.tips;
  }
  set tips(list: readonly string[]) {
    this.#customTips = list;
  }

  /**
   * Textes affichés : ceux de la langue (attribut `lang` de l'élément ou d'un parent, sinon celle
   * de la page ; français ou anglais), avec les remplacements donnés en écriture.
   * Les attributs `label`, `ready-label`, `error-label`, `action-label` restent prioritaires.
   */
  get texts(): LoaderTexts {
    this.#texts ??= resolveTexts(this.#locale(), this.#textsOverride);
    return this.#texts;
  }
  set texts(override: TextsOverride | undefined) {
    this.#textsOverride = override;
    this.#textsChanged();
  }

  #locale() {
    const lang =
      this.closest("[lang]")?.getAttribute("lang") ??
      (typeof document !== "undefined" ? document.documentElement.lang : "");
    return localeFor(lang);
  }

  #textsChanged() {
    this.#texts = undefined;
    this.#applyTexts();
    this.#render();
    this.#paint();
  }

  /** Textes fixes du gabarit (boutons, titre des anecdotes). */
  #applyTexts() {
    if (!this.#labelEl) return;
    const t = this.texts;
    (this.shadowRoot?.querySelector(".tip-title") as HTMLElement).textContent = t.tipTitle;
    this.#retryBtn.textContent = t.retry;
    this.#dismissBtn.textContent = t.dismiss;
    this.#cancelBtn.setAttribute("aria-label", t.cancel);
    this.#cancelBtn.title = t.cancel;
  }

  /** Annule le chargement : ferme la fenêtre et interrompt la tâche suivie par track(). */
  cancel(): void {
    if (this.state !== "brewing") return;
    this.#emit("litha-cancel");
    this.#abort?.abort(new DOMException(this.texts.cancelled, "AbortError"));
    void this.close();
  }

  /** Ouvre la fenêtre et lance la préparation. */
  show(): void {
    this.open = true;
  }

  /** Termine la préparation : la boisson est prête. */
  complete(): void {
    if (this.state !== "brewing" && this.state !== "closed") return;
    if (this.state === "closed") this.#openDialog();
    this.#stopSimulation();
    this.#target = 100;
    // on annonce « prêt » une fois le verre plein (le loop termine le remplissage)
    if (
      typeof requestAnimationFrame === "function" &&
      !prefersReducedMotion() &&
      this.#shown < 99.5
    ) {
      this.#completing = true;
      this.#loop();
      return;
    }
    this.#becomeReady();
  }

  #becomeReady() {
    this.#completing = false;
    this.#stopTimers();
    this.#setState("ready");
    this.#emit("litha-ready");
    const delay = Number(this.getAttribute("auto-close"));
    if (Number.isFinite(delay) && delay > 0) {
      this.#autoCloseTimer = setTimeout(() => void this.close(), delay);
    } else if (!this.hasAttribute("no-action")) {
      this.#actionBtn.focus();
    }
  }

  /** Renverse le verre (utilisé en cas d'erreur), puis ferme. */
  async spill(): Promise<void> {
    await this.#fail(false);
  }

  /**
   * Renverse le verre. Si `canRetry`, propose « Réessayer » / « Fermer » et renvoie le choix ;
   * sinon (ou si l'utilisateur ferme), ferme la fenêtre et renvoie false.
   */
  async #fail(canRetry: boolean): Promise<boolean> {
    if (this.state === "closed" || this.state === "spilled") return false;
    this.#completing = false;
    this.#stopTimers();
    this.#stopSimulation();
    clearTimeout(this.#autoCloseTimer);
    const animate = !prefersReducedMotion() && typeof requestAnimationFrame === "function";
    let finished: Promise<void> = Promise.resolve();
    if (animate) {
      const volume = volumeOfHeight((this.#shown / 100) * totalAmount(this.#drink));
      const now = performance.now();
      finished = new Promise<void>((done) => {
        this.#spill = {
          start: now,
          last: now,
          volume,
          spilled: 0,
          left: 1e9,
          right: -1e9,
          drips: 0,
          done,
        };
      });
    }
    this.#setState("spilled");
    this.#emit("litha-spill");
    if (animate) {
      this.#loop();
      await Promise.race([finished, wait(4000)]);
    } else this.#puddle.setAttribute("rx", "26");
    if (canRetry && (this.state as LoaderState) === "spilled") {
      const retry = await new Promise<boolean>((choose) => {
        this.#retryChoice = choose;
        this.#render();
        this.#retryBtn.focus();
      });
      this.#retryChoice = undefined;
      if (retry) {
        this.#emit("litha-retry");
        this.#restart();
        return true;
      }
    } else await wait(animate ? 900 : 1600);
    await this.close();
    return false;
  }

  /** Relance la préparation après un renversement : un verre propre, l'égouttoir essuyé. */
  #restart() {
    this.#spill = undefined;
    this.#spillAngle = 0;
    this.#clearEffects();
    this.#target = this.progress ?? 0;
    this.#shown = 0;
    this.#sugarDropped = 0;
    this.#setState("brewing");
    this.#cup.animate?.(
      [
        { transform: "translateY(-16px)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 350, easing: "ease-out" },
    );
    this.#startTimers();
    if (this.progress === null) this.#startSimulation();
    this.#loop();
  }

  #clearEffects() {
    this.#sugarLayer.replaceChildren();
    this.#sugarFront.replaceChildren();
    this.#fx.replaceChildren();
    this.#drips.replaceChildren();
    this.#spillStream.setAttribute("d", "");
    this.#puddle.setAttribute("rx", "0");
  }

  /** Échap ou clic sur le fond. */
  #dismiss(allowCancel: boolean) {
    if (this.state === "ready") void this.close();
    else if (this.#retryChoice) this.#retryChoice(false);
    else if (allowCancel && this.#canCancel) this.cancel();
  }

  #startTimers() {
    this.#stopTimers();
    const tips = this.tips;
    if (tips.length && !this.hasAttribute("no-tips")) {
      this.#tipIndex = Math.floor(Math.random() * tips.length);
      const next = () => {
        this.#tipText.textContent = tips[this.#tipIndex++ % tips.length] ?? "";
        this.#tipEl.hidden = false;
        this.#tipEl.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
        this.#tipTimer = setTimeout(next, TIP_EVERY);
      };
      this.#tipTimer = setTimeout(next, TIP_DELAY);
    }
    if (this.#abort || this.hasAttribute("cancelable")) {
      const after = Number(this.getAttribute("cancel-after") ?? CANCEL_AFTER);
      this.#cancelTimer = setTimeout(() => {
        this.#canCancel = true;
        this.#render();
      }, after);
    }
  }

  #stopTimers() {
    clearTimeout(this.#tipTimer);
    clearTimeout(this.#cancelTimer);
    this.#tipTimer = undefined;
    this.#canCancel = false;
    if (this.#tipEl) this.#tipEl.hidden = true;
  }

  /** Ferme la fenêtre (en tendant le verre si la boisson est prête). Résout une fois fermée. */
  close(): Promise<void> {
    if (this.state === "closed") return Promise.resolve();
    if (this.#closing) return this.#closing;
    clearTimeout(this.#autoCloseTimer);
    this.#stopSimulation();
    this.#stopTimers();
    this.#retryChoice?.(false);
    const animate = !prefersReducedMotion();
    this.#closing = new Promise<void>((resolve) => {
      const finish = () => {
        if (this.#dialog.open) this.#dialog.close();
        if (this.#raf) cancelAnimationFrame(this.#raf);
        this.#raf = 0;
        this.#target = 0;
        this.#shown = 0;
        this.#sugarDropped = 0;
        this.#spill = undefined;
        this.#spillAngle = 0;
        this.#completing = false;
        this.#clearEffects();
        this.removeAttribute("leaving");
        this.#setState("closed");
        this.removeAttribute("open");
        this.#closing = undefined;
        this.#emit("litha-close");
        resolve();
      };
      if (!animate) finish();
      else if (this.state === "ready") {
        this.#setState("serving");
        setTimeout(finish, SERVE_MS);
      } else {
        this.setAttribute("leaving", "");
        setTimeout(finish, LEAVE_MS);
      }
    });
    return this.#closing;
  }

  /**
   * Affiche le loader pendant une ou plusieurs tâches.
   * - Tableau : la progression suit le nombre de tâches terminées.
   * - Fonction : elle reçoit un `AbortSignal` (bouton « Annuler » proposé après `cancel-after` ms)
   *   et peut être relancée : en cas d'erreur, l'utilisateur choisit « Réessayer » ou « Fermer ».
   * En cas d'erreur, le verre se renverse ; si l'utilisateur ferme, l'erreur est relancée.
   * En cas d'annulation, la promesse est rejetée avec une `AbortError`.
   */
  async track<T>(task: Task<T>): Promise<T>;
  async track<T>(tasks: readonly Promise<T>[]): Promise<T[]>;
  async track<T>(input: Task<T> | readonly Promise<T>[]): Promise<T | T[]> {
    if (Array.isArray(input)) {
      const tasks = input as readonly Promise<T>[];
      try {
        let done = 0;
        this.progress = 0;
        this.show();
        const result = await Promise.all(
          tasks.map((t) =>
            t.then((v) => {
              done += 1;
              this.progress = (done / tasks.length) * 100;
              return v;
            }),
          ),
        );
        this.complete();
        return result;
      } catch (error) {
        await this.#fail(false);
        throw error;
      }
    }
    const task = input as Task<T>;
    const run = typeof task === "function" ? task : undefined;
    for (;;) {
      const abort = run ? new AbortController() : undefined;
      this.#abort = abort;
      this.show();
      if (this.state === "brewing") this.#startTimers();
      try {
        const work = run && abort ? run(abort.signal) : (task as Promise<T>);
        const result = await (abort
          ? Promise.race([
              work,
              new Promise<never>((_, reject) =>
                abort.signal.addEventListener("abort", () => reject(abort.signal.reason), {
                  once: true,
                }),
              ),
            ])
          : work);
        this.complete();
        return result;
      } catch (error) {
        if (abort?.signal.aborted) throw error; // annulé : la fenêtre se ferme déjà
        const retry = await this.#fail(run !== undefined && !this.hasAttribute("no-retry"));
        if (!retry) throw error;
      } finally {
        if (this.#abort === abort) this.#abort = undefined;
      }
    }
  }

  // ---------- interne : cycle de vie ----------

  #openDialog() {
    if (!this.isConnected || this.state !== "closed") return;
    clearTimeout(this.#autoCloseTimer);
    this.#drink = this.#resolveDrink();
    this.#texts = undefined; // la langue de la page a pu changer depuis
    this.#applyTexts();
    this.#target = this.progress ?? 0;
    this.#shown = 0;
    this.#sugarDropped = 0;
    this.#setState("brewing");
    if (!this.#dialog.open) {
      try {
        this.#dialog.showModal();
      } catch {
        this.#dialog.setAttribute("open", ""); // environnements sans showModal
      }
    }
    if (!this.hasAttribute("open")) this.setAttribute("open", "");
    if (this.progress === null) this.#startSimulation();
    this.#startTimers();
    this.#loop();
    this.#emit("litha-open");
  }

  #onProgressAttr() {
    if (this.state !== "brewing") return;
    const p = this.progress;
    if (p === null) {
      this.#startSimulation();
      return;
    }
    this.#stopSimulation();
    this.#setTarget(p);
    if (p >= 100) this.complete();
  }

  #setTarget(value: number) {
    this.#target = clamp(value);
    if (this.state === "brewing") this.#loop();
    this.#render();
    if (this.state === "brewing") this.#emit("litha-progress", { progress: this.#target });
  }

  #startSimulation() {
    if (this.#simTimer) return;
    const from = this.#target;
    let elapsed = 0;
    this.#simTimer = setInterval(() => {
      elapsed += SIM_STEP;
      const p = from + ((100 - from) * elapsed) / (elapsed + SIM_HALF);
      this.#setTarget(Math.min(SIM_MAX, Math.max(this.#target, p)));
    }, SIM_STEP);
  }

  #stopSimulation() {
    clearInterval(this.#simTimer);
    this.#simTimer = undefined;
  }

  #resolveDrink(): Drink {
    const id = this.getAttribute("drink");
    if (id === "random") return DRINKS[Math.floor(Math.random() * DRINKS.length)] as Drink;
    return findDrink(id);
  }

  #setState(state: LoaderState) {
    this.setAttribute("state", state);
    this.#render();
    this.#paint();
  }

  // ---------- interne : rendu ----------

  /** Boucle d'animation : rapproche le niveau affiché de la cible, anime le renversement. */
  #loop() {
    if (this.#raf || typeof requestAnimationFrame !== "function") return;
    const tick = (now: number) => {
      if (this.#spill) this.#stepSpill(now);
      else {
        const diff = this.#target - this.#shown;
        this.#shown = Math.abs(diff) < 0.05 ? this.#target : this.#shown + diff * 0.12;
        if (this.#completing && this.#shown >= 99.5) this.#becomeReady();
      }
      this.#paint();
      if (this.state === "brewing") this.#render();
      // au repos (niveau atteint, renversement terminé) on arrête la boucle : #setTarget la relance
      const sp = this.#spill;
      const busy = sp
        ? now - sp.start < SPILL_SETTLED || sp.volume >= 0.5
        : this.#completing || this.#shown !== this.#target;
      this.#raf = this.state !== "closed" && busy ? requestAnimationFrame(tick) : 0;
    };
    this.#raf = requestAnimationFrame(tick);
  }

  /** Une étape du renversement : le liquide au-dessus du bord le plus bas s'écoule sur l'égouttoir. */
  #stepSpill(now: number) {
    const sp = this.#spill;
    if (!sp) return;
    const dt = Math.max(1, Math.min(50, now - sp.last));
    sp.last = now;
    const t = now - sp.start;
    const angle = spillAngle(t);
    const poly = UPRIGHT.map((p) => rotate(p, angle, PIVOT));
    const a = poly[0] as Point;
    const b = poly[1] as Point;
    const lip = a[1] > b[1] ? a : b;
    const capacity = areaBelow(poly, lip[1]);
    const flow = sp.volume > capacity ? Math.min(sp.volume - capacity, SPILL_RATE * dt) : 0;
    sp.volume = Math.max(0, sp.volume - flow);
    sp.spilled += flow;
    this.#spillAngle = angle;

    // filet qui coule du bord vers l'égouttoir
    const landX = lip[0] - 5;
    let stream = "";
    if (flow > 0.01) {
      sp.left = Math.min(sp.left, landX);
      sp.right = Math.max(sp.right, landX);
      if (TRAY.top + 1 - lip[1] > 2)
        stream = `M${lip[0]} ${lip[1]} Q${lip[0] - 6} ${lip[1] + 3} ${landX} ${TRAY.top + 1}`;
      this.#spillStream.style.strokeWidth = String(
        1.4 + 2.6 * Math.min(1, flow / (SPILL_RATE * dt)),
      );
    }
    this.#spillStream.setAttribute("d", stream);

    // flaque qui s'étale ; si elle déborde de l'égouttoir, quelques gouttes tombent
    if (sp.spilled > 0) {
      const spread = 40 * Math.sqrt(sp.spilled / CAPACITY);
      const left = sp.left - 3 - spread;
      const right = sp.right + 3 + spread * 0.5;
      this.#puddle.setAttribute("cx", String((left + right) / 2));
      this.#puddle.setAttribute("rx", String((right - left) / 2));
      if (left < TRAY.left + 1 && sp.drips < 3 && t > 1100 + sp.drips * 380) {
        sp.drips += 1;
        this.#drip();
      }
    }
    if (t > 1150 && sp.volume < 0.5) sp.done();
  }

  #drip() {
    const d = svgEl("circle", { cx: TRAY.left + 2, cy: TRAY.top + 7, r: 1.7, class: "drip" });
    if (typeof d.animate !== "function") return;
    d.style.fill = LAYER_COLOR[dominantKind(this.#drink)];
    this.#drips.append(d);
    d.animate(
      [
        { transform: "translateY(0) scale(0.6)", opacity: 1 },
        { transform: "translateY(22px) scale(1, 1.3)", opacity: 1, offset: 0.85 },
        { transform: "translateY(24px) scale(1.8, 0.4)", opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(0.5, 0, 1, 0.6)", fill: "forwards" },
    );
  }

  /** Textes, boutons, accessibilité. */
  #render() {
    if (!this.#labelEl) return;
    const t = this.texts;
    const drink = this.#drink;
    const state = this.state;
    let label: string;
    if (state === "spilled") label = this.getAttribute("error-label") ?? t.error;
    else if (state === "ready" || state === "serving")
      label =
        this.getAttribute("ready-label") ??
        readyText(drink, t, !this.#textsOverride?.drinks?.[drink.id]);
    else label = this.getAttribute("label") ?? stepLabel(drink, this.#shown / 100, t.steps);
    if (this.#labelEl.textContent !== label) this.#labelEl.textContent = label;

    const rounded = Math.round(this.#target);
    this.#progressEl.setAttribute("aria-valuenow", String(rounded));
    this.#progressEl.setAttribute("aria-valuetext", `${rounded} %, ${drinkName(drink, t)}`);
    this.#actionBtn.textContent = this.getAttribute("action-label") ?? t.action;
    this.#actionBtn.hidden = !(state === "ready" && !this.hasAttribute("no-action"));
    const choosing = state === "spilled" && this.#retryChoice !== undefined;
    this.#retryBtn.hidden = !choosing;
    this.#dismissBtn.hidden = !choosing;
    this.#cancelBtn.hidden = !(state === "brewing" && this.#canCancel);
  }

  /** Dessin SVG : liquide par couches, filets, écran, latte art, sucre. */
  #paint() {
    if (!this.#svg) return;
    const drink = this.#drink;
    const state = this.state;
    const spilling = state === "spilled" && this.#spill !== undefined;
    const angle = spilling ? this.#spillAngle : state === "spilled" ? -90 : 0;
    const fraction = this.#shown / 100;
    const transform = angle ? `rotate(${angle} ${PIVOT[0]} ${PIVOT[1]})` : "";
    this.#glassGroup.setAttribute("transform", transform);
    this.#glassClip.setAttribute("transform", transform);

    // couches : bornes en volume, puis hauteur (surface horizontale) de chaque borne pour l'angle courant
    const poly = angle ? UPRIGHT.map((p) => rotate(p, angle, PIVOT)) : UPRIGHT;
    const volume = spilling
      ? (this.#spill?.volume ?? 0)
      : state === "spilled"
        ? 0
        : volumeOfHeight(fraction * totalAmount(drink));
    const parts: string[] = [];
    let height = 0;
    let lowY = Math.max(...poly.map((p) => p[1]));
    let surfaceY = lowY;
    let surfaceKind: Layer["kind"] = drink.layers[0]?.kind ?? "coffee";
    for (const layer of drink.layers) {
      const from = volumeOfHeight(height);
      height += layer.amount;
      const to = Math.min(volume, volumeOfHeight(height));
      if (to <= from) break;
      const y = levelFor(poly, to);
      parts.push(
        `<rect x="0" y="${y}" width="300" height="${lowY - y + 0.4}" fill="${LAYER_COLOR[layer.kind]}"/>`,
      );
      surfaceKind = layer.kind;
      lowY = y;
      surfaceY = y;
    }
    if (!angle && volume > 0.5) {
      const color =
        surfaceKind === "coffee"
          ? "color-mix(in srgb, var(--litha-coffee), #fff 15%)"
          : LAYER_COLOR[surfaceKind];
      parts.push(
        `<ellipse cx="${GLASS.cx}" cy="${surfaceY}" rx="${halfWidthAt(surfaceY)}" ry="2.6" fill="${color}"/>`,
      );
    }
    this.#liquid.innerHTML = parts.join("");
    this.#surfaceY = surfaceY;
    this.#surfaceKind = surfaceKind;
    this.#spillStream.style.stroke = STREAM_COLOR[surfaceKind];
    this.#puddle.style.fill = LAYER_COLOR[dominantKind(drink)];
    this.#liquidClip.setAttribute("y", String(surfaceY));
    this.#liquidClip.setAttribute("height", String(Math.max(0, GLASS.bottom - surfaceY)));

    const pouring = pouringLayer(drink, Math.min(this.#target, 99.9) / 100);
    for (const s of this.#streams) {
      s.setAttribute("y2", String(surfaceY));
      s.style.stroke = STREAM_COLOR[pouring?.kind ?? "coffee"];
    }

    this.#ring.setAttribute("stroke-dashoffset", String(RING_LENGTH * (1 - fraction)));
    this.#cupFill.style.setProperty("--fill", String(fraction));
    const t = this.texts;
    fitName(this.#screenName, drinkName(drink, t));
    fitText(
      this.#screenValue,
      state === "spilled"
        ? t.screenError
        : state === "ready" || state === "serving"
          ? t.screenReady
          : `${Math.round(this.#shown)} %`,
      17,
      76,
    );

    // finition sur le dessus (latte art, cacao…), une fois la boisson prête
    const kind: ArtKind | "" =
      state === "ready" || state === "serving"
        ? drink.art === "cocoa" && this.getAttribute("theme") === "noel"
          ? "marshmallow"
          : drink.art
        : "";
    if (this.#art.dataset.kind !== kind) {
      this.#art.dataset.kind = kind;
      this.#art.innerHTML = kind ? ART[kind] : "";
    }
    if (kind) this.#art.setAttribute("transform", `translate(${GLASS.cx} ${surfaceY})`);

    // sucre
    const sugar = Math.min(3, Math.max(0, Math.round(Number(this.getAttribute("sugar")) || 0)));
    this.#screenSugar.forEach((icon, i) => {
      icon.style.display = i < sugar ? "" : "none";
      icon.setAttribute("x", String(GLASS.cx - 5 + (i - (sugar - 1) / 2) * 12));
    });
    const nextAt = SUGAR_AT[this.#sugarDropped];
    if (
      state === "brewing" &&
      this.#sugarDropped < sugar &&
      nextAt !== undefined &&
      fraction >= nextAt
    ) {
      this.#sugarDropped += 1;
      this.#dropSugar();
    }
  }

  #dropSugar() {
    const icon = this.#screenSugar[this.#sugarDropped - 1];
    if (icon)
      icon.style.transformOrigin = `${Number(icon.getAttribute("x")) + 5}px ${SCREEN_SUGAR_Y + 5.5}px`;
    icon?.animate?.(
      [{ transform: "scale(1)" }, { transform: "scale(1.6)" }, { transform: "scale(1)" }],
      { duration: 500, easing: "ease-out" },
    );
    if (prefersReducedMotion()) return;
    // 1) le morceau apparaît à côté du bec, saute et arrive au-dessus de l'ouverture du verre
    //    (devant le verre) ; 2) il tombe tout droit dedans (derrière la paroi avant), éclabousse et coule.
    const side = this.#sugarDropped % 2 === 1 ? -1 : 1;
    const x = GLASS.cx + side * 38;
    const landX = GLASS.cx + side * 11;
    const cy = 213.5;
    const cube = svgEl("g", { class: "sugar-cube" });
    cube.append(svgEl("use", { href: "#sugar", x: x - 7, y: cy - 7.5, width: 14, height: 15 }));
    cube.style.transformOrigin = `${x}px ${cy}px`;
    if (typeof cube.animate !== "function") return;
    this.#sugarFront.append(cube);
    const dx = landX - x;
    const aboveY = GLASS.top - 12 - cy;
    const pos = (ty: number, deg: number, scale = 1) =>
      `translate(${dx}px, ${ty}px) scale(${scale}) rotate(${side * deg}deg)`;
    cube.animate(
      [
        { transform: "translate(0, 0) scale(0) rotate(0deg)" },
        { transform: "translate(0, 0) scale(1.15) rotate(0deg)", offset: 0.25 },
        {
          transform: `translate(${dx * 0.45}px, -12px) scale(1) rotate(${side * -15}deg)`,
          offset: 0.55,
          easing: "cubic-bezier(0.4, 0, 1, 1)",
        },
        { transform: pos(aboveY, -30) },
      ],
      { duration: 700, fill: "forwards" },
    ).onfinish = () => {
      if (this.state !== "brewing") return cube.remove();
      this.#sugarLayer.append(cube); // passe derrière la paroi avant et le liquide
      const hitY = this.#surfaceY - cy;
      const fall = cube.animate([{ transform: pos(aboveY, -30) }, { transform: pos(hitY, -38) }], {
        duration: 140 + (hitY - aboveY) * 3,
        easing: "cubic-bezier(0.5, 0, 1, 1)",
        fill: "forwards",
      });
      fall.onfinish = () => {
        this.#splash(landX);
        cube.animate(
          [
            { transform: pos(hitY, -38), opacity: 1 },
            { transform: pos(hitY + 8, -46), opacity: 0 },
          ],
          {
            duration: 260,
            easing: "ease-in",
            fill: "forwards",
          },
        ).onfinish = () => cube.remove();
      };
    };
  }

  /** Éclaboussure à l'arrivée du sucre : gouttes projetées et ondes à la surface. */
  #splash(x: number) {
    if (this.state !== "brewing") return;
    const y = this.#surfaceY;
    const kind = this.#surfaceKind;
    const color =
      kind === "coffee" || kind === "chocolate" ? "var(--litha-crema)" : LAYER_COLOR[kind];
    // gouttes projetées vers le haut, qui retombent dans le café (vers le centre du verre)
    const inward = x < GLASS.cx ? 1 : -1;
    for (const [vx, vy, r] of [
      [-6, -12, 1.7],
      [-2, -17, 1.3],
      [3, -19, 1.2],
      [7, -14, 1.8],
    ] as const) {
      const drop = svgEl("circle", { cx: x, cy: y, r, class: "splash", fill: color });
      this.#fx.append(drop);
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
      this.#fx.append(ring);
      ring.animate(
        [
          { transform: "scale(1)", opacity: 0.95 },
          { transform: "scale(4, 2)", opacity: 0 },
        ],
        { duration: 700, delay, easing: "ease-out", fill: "backwards" },
      ).onfinish = () => ring.remove();
    }
  }

  #emit<K extends keyof LithaEventMap>(type: K, detail?: LithaEventMap[K]["detail"]) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }
}
