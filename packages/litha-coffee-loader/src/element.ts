import { ART, type ArtKind, artFor } from "./art";
import { canAnimate, clamp, prefersReducedMotion, wait } from "./dom";
import { DRINKS, type Drink, findDrink, type Layer, pouringLayer } from "./drinks";
import { drip, dropSugar, pulseScreenSugar, type SugarScene } from "./effects";
import {
  dominantKind,
  halfWidthAt,
  LAYER_COLOR,
  liquidBands,
  Spill,
  STREAM_COLOR,
  volumeOf,
} from "./liquid";
import { GLASS, machineSvg, PIVOT, RING_LENGTH } from "./machine";
import { SIM_STEP_MS, simulatedProgress } from "./progress";
import { fitName, fitText } from "./screen-text";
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

/** Tâche suivie : promesse, ou fonction (relançable, reçoit un signal d'annulation). */
export type Task<T> = Promise<T> | ((signal: AbortSignal) => Promise<T>);

/** Moments (fraction du remplissage) où tombent les sucres. */
const SUGAR_AT = [0.3, 0.52, 0.72];
/** Durée de la sortie « on vous tend le verre », et de la fermeture simple. */
const SERVE_MS = 750;
const LEAVE_MS = 220;
/** Première anecdote après ce délai, puis une nouvelle à intervalle régulier. */
const TIP_DELAY_MS = 3500;
const TIP_EVERY_MS = 6500;
/** Délai par défaut avant de proposer d'annuler (une attente de plus de ~10 s doit être interruptible). */
const CANCEL_AFTER_MS = 8000;
/** Le renversement ne bloque jamais plus longtemps que ça avant la suite (choix ou fermeture). */
const SPILL_MAX_MS = 4000;
/** Vitesse à laquelle le niveau affiché rattrape la cible (fraction de l'écart par image). */
const EASE_PER_FRAME = 0.12;

// Permet d'importer le module côté serveur (SSR) sans planter : HTMLElement n'y existe pas.
const Base: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

const TEMPLATE = `
  <style>${styles}</style>
  <dialog part="dialog" aria-labelledby="label">
    <div class="snow" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${5 + (i % 5)}s;--delay:-${((i * 1.3) % 6).toFixed(1)}s;--s:${2 + (i % 3)}px"></i>`).join("")}</div>
    <div class="stage" part="stage">${machineSvg}</div>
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

/** Éléments du shadow DOM manipulés par le composant. */
function queryParts(root: ShadowRoot) {
  const $ = <T extends Element>(selector: string) => root.querySelector(selector) as T;
  return {
    dialog: $<HTMLDialogElement>("dialog"),
    label: $<HTMLElement>(".label"),
    progressbar: $<HTMLElement>("[role=progressbar]"),
    tip: $<HTMLElement>(".tip"),
    tipTitle: $<HTMLElement>(".tip-title"),
    tipText: $<HTMLElement>(".tip-text"),
    action: $<HTMLButtonElement>(".action"),
    retry: $<HTMLButtonElement>(".retry"),
    dismiss: $<HTMLButtonElement>(".secondary"),
    cancel: $<HTMLButtonElement>(".cancel"),
    // machine
    cup: $<SVGGElement>(".cup"),
    glassGroup: $<SVGGElement>(".glass-group"),
    glassClip: $<SVGPathElement>(".glass-clip-path"),
    liquid: $<SVGGElement>(".liquid"),
    liquidClip: $<SVGRectElement>(".liquid-clip-rect"),
    art: $<SVGGElement>(".art"),
    fx: $<SVGGElement>(".fx"),
    streams: [...root.querySelectorAll<SVGLineElement>(".stream")],
    spillStream: $<SVGPathElement>(".spill-stream"),
    puddle: $<SVGEllipseElement>(".puddle"),
    drips: $<SVGGElement>(".drips"),
    sugarFront: $<SVGGElement>(".sugar-front"),
    sugarInside: $<SVGGElement>(".sugar-layer"),
    // écran
    ring: $<SVGCircleElement>(".ring"),
    screenName: $<SVGTextElement>(".screen-name"),
    screenValue: $<SVGTextElement>(".screen-value"),
    screenCup: $<SVGRectElement>(".cup-fill"),
    screenSugar: [...root.querySelectorAll<SVGUseElement>(".screen-sugar use")],
  };
}

/**
 * `<litha-coffee-loader>` : fenêtre modale de chargement où une machine Litha Espresso prépare
 * une boisson au rythme de la progression.
 *
 * Attributs : `open`, `progress` (0-100 ; absent = progression simulée), `drink` (id ou `random`),
 * `sugar` (0-3), `theme` (`noel`), `lang`, `label`, `ready-label`, `error-label`, `action-label`,
 * `auto-close` (ms), `no-action`, `no-tips`, `no-retry`, `cancelable`, `cancel-after` (ms).
 * Reflété : `state` (closed, brewing, ready, serving, spilled).
 */
export class LithaCoffeeLoader extends Base {
  static readonly observedAttributes = [
    "open",
    "progress",
    "drink",
    "sugar",
    "lang",
    "label",
    "ready-label",
    "error-label",
    "action-label",
    "no-action",
  ];

  #ui!: ReturnType<typeof queryParts>;
  /** Calques et état utilisés par l'animation du sucre. */
  #sugarScene!: SugarScene;

  // progression
  /** Progression logique (cible, 0-100). */
  #target = 0;
  /** Progression affichée, qui rattrape la cible en douceur. */
  #shown = 0;
  /** complete() appelé : on attend que le verre soit plein pour annoncer « prêt ». */
  #completing = false;
  #simTimer: ReturnType<typeof setInterval> | undefined;
  #raf = 0;

  // boisson
  #drink: Drink = findDrink(null);
  #sugarDropped = 0;
  /** Surface du liquide (y SVG) et couche du dessus au dernier dessin. */
  #surface: { y: number; kind: Layer["kind"] } = { y: GLASS.bottom, kind: "coffee" };
  #spill: Spill | undefined;
  #spillAngle = 0;
  /** Résolu quand le verre renversé est vide. */
  #spillEmptied: (() => void) | undefined;

  // textes et minuteries
  #customTips: readonly string[] | undefined;
  #textsOverride: TextsOverride | undefined;
  /** Textes résolus (langue + remplacements), recalculés quand l'une ou l'autre change. */
  #texts: LoaderTexts | undefined;
  #tipTimer: ReturnType<typeof setTimeout> | undefined;
  #tipIndex = 0;
  #cancelTimer: ReturnType<typeof setTimeout> | undefined;
  #autoCloseTimer: ReturnType<typeof setTimeout> | undefined;
  #canCancel = false;

  // tâche suivie et fermeture
  #abort: AbortController | undefined;
  /** Après un renversement : choix « Réessayer » (true) ou « Fermer » (false). */
  #retryChoice: ((retry: boolean) => void) | undefined;
  #closing: Promise<void> | undefined;
  /** Incrémenté à chaque ouverture : une suite asynchrone vérifie qu'elle concerne toujours la même. */
  #session = 0;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = TEMPLATE;
    const ui = queryParts(root);
    this.#ui = ui;
    this.#sugarScene = {
      front: ui.sugarFront,
      inside: ui.sugarInside,
      fx: ui.fx,
      brewing: () => this.state === "brewing",
      surface: () => this.#surface,
    };

    ui.action.addEventListener("click", () => void this.close());
    ui.retry.addEventListener("click", () => this.#retryChoice?.(true));
    ui.dismiss.addEventListener("click", () => this.#retryChoice?.(false));
    ui.cancel.addEventListener("click", () => this.cancel());
    // Échap : ferme une fois prêt, « Fermer » après un renversement, annule si c'est proposé.
    ui.dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.#dismiss(true);
    });
    // Le navigateur peut fermer la fenêtre sans passer par « cancel » (Échap répété dans Chrome) :
    // on la rouvre tant que le chargement n'est pas fini, sinon on ferme proprement.
    ui.dialog.addEventListener("close", () => {
      if (this.state === "closed" || this.#closing) return;
      if (this.state === "ready") void this.close();
      else this.#showModal();
    });
    // Clic sur le fond : comme Échap, sauf l'annulation (trop facile à déclencher par mégarde).
    ui.dialog.addEventListener("click", (e) => {
      if (e.target !== ui.dialog) return;
      const r = ui.dialog.getBoundingClientRect();
      const outside =
        e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) this.#dismiss(false);
    });
  }

  connectedCallback() {
    if (!this.hasAttribute("state")) this.setAttribute("state", "closed");
    this.#drink = this.#resolveDrink();
    this.#applyTexts();
    this.#update();
    if (this.state !== "closed") this.#resume();
    else if (this.hasAttribute("open")) this.#openDialog();
  }

  /** Élément déplacé dans le document pendant un chargement : on reprend là où on en était. */
  #resume() {
    const { dialog } = this.#ui;
    if (dialog.open && !isModal(dialog)) dialog.close(); // retiré du top layer au déplacement
    this.#showModal();
    if (this.state === "brewing") {
      if (this.progress === null && !this.#completing) this.#startSimulation();
      this.#startTimers();
    }
    this.#loop();
  }

  disconnectedCallback() {
    this.#stopSimulation();
    this.#stopTimers();
    clearTimeout(this.#autoCloseTimer);
    this.#stopLoop();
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
        break;
      case "lang":
        this.#texts = undefined;
        this.#applyTexts();
        break;
    }
    this.#update();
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

  /** Anecdotes affichées pendant l'attente (par défaut : celles de la langue). `[]` pour aucune. */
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
    this.#texts = undefined;
    this.#applyTexts();
    this.#update();
  }

  /** Ouvre la fenêtre et lance la préparation. */
  show(): void {
    this.open = true;
  }

  /** Termine la préparation : la boisson est prête (une fois le verre plein). */
  complete(): void {
    if (this.state !== "brewing" && this.state !== "closed") return;
    if (this.state === "closed") this.#openDialog();
    if (this.state === "closed") return; // pas dans le document : rien à afficher
    this.#stopSimulation();
    this.#target = 100;
    if (canAnimate() && this.#shown < 99.5) {
      this.#completing = true; // la boucle d'animation finit de remplir, puis annonce « prêt »
      this.#loop();
    } else this.#becomeReady();
  }

  /** Annule le chargement : ferme la fenêtre et interrompt la tâche suivie par track(). */
  cancel(): void {
    if (this.state !== "brewing") return;
    this.#emit("litha-cancel");
    this.#abort?.abort(new DOMException(this.texts.cancelled, "AbortError"));
    void this.close();
  }

  /** Renverse le verre (utilisé en cas d'erreur), puis ferme. */
  async spill(): Promise<void> {
    await this.#fail(false);
  }

  /** Ferme la fenêtre (en tendant le verre si la boisson est prête). Résout une fois fermée. */
  close(): Promise<void> {
    if (this.state === "closed") return Promise.resolve();
    if (this.#closing) return this.#closing;
    clearTimeout(this.#autoCloseTimer);
    this.#stopSimulation();
    this.#stopTimers();
    this.#retryChoice?.(false);
    this.#closing = new Promise<void>((resolve) => {
      const finish = () => {
        if (this.#ui.dialog.open) this.#ui.dialog.close();
        this.#stopLoop();
        this.#reset();
        this.removeAttribute("leaving");
        this.#setState("closed");
        this.removeAttribute("open");
        this.#closing = undefined;
        this.#emit("litha-close");
        resolve();
      };
      if (prefersReducedMotion()) finish();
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
    if (Array.isArray(input)) return this.#trackAll(input as readonly Promise<T>[]);
    const task = input as Task<T>;
    const run = typeof task === "function" ? task : undefined;
    for (;;) {
      const abort = run ? new AbortController() : undefined;
      this.#abort = abort;
      this.show();
      if (this.state === "brewing") this.#startTimers();
      try {
        const result = await (run && abort
          ? Promise.race([run(abort.signal), rejectOnAbort(abort.signal)])
          : (task as Promise<T>));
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

  // ---------- interne : déroulement ----------

  async #trackAll<T>(tasks: readonly Promise<T>[]): Promise<T[]> {
    try {
      let done = 0;
      this.progress = 0;
      this.show();
      const result = await Promise.all(
        tasks.map((t) =>
          t.then((value) => {
            done += 1;
            this.progress = (done / tasks.length) * 100;
            return value;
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

  #openDialog() {
    if (!this.isConnected || this.state !== "closed") return;
    this.#session += 1;
    clearTimeout(this.#autoCloseTimer);
    this.#drink = this.#resolveDrink();
    this.#texts = undefined; // la langue de la page a pu changer depuis
    this.#applyTexts();
    this.#reset();
    this.#target = this.progress ?? 0;
    this.#setState("brewing");
    this.#showModal();
    if (!this.hasAttribute("open")) this.setAttribute("open", "");
    if (this.progress === null) this.#startSimulation();
    this.#startTimers();
    this.#loop();
    this.#emit("litha-open");
  }

  #showModal() {
    const { dialog } = this.#ui;
    if (dialog.open) return;
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute("open", ""); // environnements sans showModal
    }
  }

  #becomeReady() {
    this.#completing = false;
    this.#stopTimers();
    this.#setState("ready");
    this.#emit("litha-ready");
    const delay = this.#msAttr("auto-close");
    if (delay !== undefined && delay > 0) {
      this.#autoCloseTimer = setTimeout(() => void this.close(), delay);
    } else if (!this.hasAttribute("no-action")) {
      this.#ui.action.focus();
    }
  }

  /**
   * Renverse le verre. Si `canRetry`, propose « Réessayer » / « Fermer » et renvoie le choix ;
   * sinon (ou si l'utilisateur ferme), ferme la fenêtre et renvoie false.
   */
  async #fail(canRetry: boolean): Promise<boolean> {
    if (this.state === "closed" || this.state === "spilled") return false;
    const session = this.#session;
    const stillSpilled = () => session === this.#session && this.state === "spilled";
    this.#completing = false;
    this.#stopTimers();
    this.#stopSimulation();
    clearTimeout(this.#autoCloseTimer);
    const animate = canAnimate();
    const emptied = new Promise<void>((resolve) => {
      this.#spillEmptied = resolve;
    });
    if (animate)
      this.#spill = new Spill(volumeOf(this.#drink, this.#shown / 100), performance.now());
    this.#setState("spilled");
    this.#emit("litha-spill");
    if (animate) {
      this.#loop();
      await Promise.race([emptied, wait(SPILL_MAX_MS)]);
    } else this.#ui.puddle.setAttribute("rx", "26");

    if (canRetry && stillSpilled()) {
      const retry = await new Promise<boolean>((choose) => {
        this.#retryChoice = choose;
        this.#render();
        this.#ui.retry.focus();
      });
      this.#retryChoice = undefined;
      if (retry) {
        this.#emit("litha-retry");
        this.#restart();
        return true;
      }
    } else await wait(animate ? 900 : 1600); // le temps de lire le message
    // l'application a pu fermer puis rouvrir le loader entre-temps : on ne ferme pas la nouvelle session
    if (stillSpilled()) await this.close();
    return false;
  }

  /** Relance la préparation après un renversement : un verre propre, l'égouttoir essuyé. */
  #restart() {
    this.#reset();
    this.#target = this.progress ?? 0;
    this.#setState("brewing");
    this.#ui.cup.animate?.(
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

  /** Verre vide et debout, égouttoir propre, effets en cours retirés. */
  #reset() {
    this.#target = 0;
    this.#shown = 0;
    this.#sugarDropped = 0;
    this.#completing = false;
    this.#spill = undefined;
    this.#spillAngle = 0;
    this.#spillEmptied = undefined;
    const ui = this.#ui;
    for (const layer of [ui.sugarInside, ui.sugarFront, ui.fx, ui.drips]) layer.replaceChildren();
    ui.spillStream.setAttribute("d", "");
    ui.puddle.setAttribute("rx", "0");
  }

  /** Échap ou clic sur le fond. */
  #dismiss(allowCancel: boolean) {
    if (this.state === "ready") void this.close();
    else if (this.#retryChoice) this.#retryChoice(false);
    else if (allowCancel && this.#canCancel) this.cancel();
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
    if (this.state !== "brewing") return;
    this.#loop();
    this.#render();
    this.#emit("litha-progress", { progress: this.#target });
  }

  #startSimulation() {
    if (this.#simTimer) return;
    const from = this.#target;
    let elapsed = 0;
    this.#simTimer = setInterval(() => {
      elapsed += SIM_STEP_MS;
      this.#setTarget(Math.max(this.#target, simulatedProgress(from, elapsed)));
    }, SIM_STEP_MS);
  }

  #stopSimulation() {
    clearInterval(this.#simTimer);
    this.#simTimer = undefined;
  }

  /** Anecdotes (après TIP_DELAY_MS) et bouton « Annuler » (après `cancel-after`). */
  #startTimers() {
    this.#stopTimers();
    const tips = this.tips;
    if (tips.length && !this.hasAttribute("no-tips")) {
      this.#tipIndex = Math.floor(Math.random() * tips.length);
      const next = () => {
        const { tip, tipText } = this.#ui;
        tipText.textContent = tips[this.#tipIndex++ % tips.length] ?? "";
        tip.hidden = false;
        tip.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
        this.#tipTimer = setTimeout(next, TIP_EVERY_MS);
      };
      this.#tipTimer = setTimeout(next, TIP_DELAY_MS);
    }
    if (this.#abort || this.hasAttribute("cancelable")) {
      const after = this.#msAttr("cancel-after") ?? CANCEL_AFTER_MS;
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
    this.#ui.tip.hidden = true;
  }

  /** Durée en ms lue dans un attribut ; `undefined` si absente ou invalide (« », « 8s », -1). */
  #msAttr(name: string): number | undefined {
    const raw = this.getAttribute(name)?.trim();
    const n = raw ? Number(raw) : Number.NaN;
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }

  #resolveDrink(): Drink {
    const id = this.getAttribute("drink");
    if (id === "random") return DRINKS[Math.floor(Math.random() * DRINKS.length)] as Drink;
    return findDrink(id);
  }

  #locale() {
    const lang =
      this.closest("[lang]")?.getAttribute("lang") ??
      (typeof document !== "undefined" ? document.documentElement.lang : "");
    return localeFor(lang);
  }

  #setState(state: LoaderState) {
    this.setAttribute("state", state);
    this.#update();
  }

  #emit<K extends keyof LithaEventMap>(type: K, detail?: LithaEventMap[K]["detail"]) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  // ---------- interne : animation et rendu ----------

  /**
   * Boucle d'animation : rapproche le niveau affiché de la cible, anime le renversement.
   * Elle s'arrête d'elle-même au repos (niveau atteint, renversement figé) ; #setTarget la relance.
   */
  #loop() {
    if (this.#raf || typeof requestAnimationFrame !== "function") return;
    const tick = (now: number) => {
      const spill = this.#spill;
      if (spill) {
        this.#stepSpill(spill, now);
      } else {
        const diff = this.#target - this.#shown;
        this.#shown = Math.abs(diff) < 0.05 ? this.#target : this.#shown + diff * EASE_PER_FRAME;
        if (this.#completing && this.#shown >= 99.5) this.#becomeReady();
      }
      this.#paint();
      if (this.state === "brewing") this.#render();
      const busy = spill ? !spill.settled(now) : this.#completing || this.#shown !== this.#target;
      this.#raf = this.state !== "closed" && busy ? requestAnimationFrame(tick) : 0;
    };
    this.#raf = requestAnimationFrame(tick);
  }

  #stopLoop() {
    if (this.#raf) cancelAnimationFrame(this.#raf);
    this.#raf = 0;
  }

  #stepSpill(spill: Spill, now: number) {
    const frame = spill.step(now);
    const ui = this.#ui;
    this.#spillAngle = frame.angle;
    ui.spillStream.setAttribute("d", frame.stream);
    if (frame.stream) ui.spillStream.style.strokeWidth = String(frame.streamWidth);
    if (frame.puddle) {
      ui.puddle.setAttribute("cx", String(frame.puddle.cx));
      ui.puddle.setAttribute("rx", String(frame.puddle.rx));
    }
    if (frame.drip) drip(ui.drips, LAYER_COLOR[dominantKind(this.#drink)]);
    if (frame.empty) this.#spillEmptied?.();
  }

  /** Textes et dessin. */
  #update() {
    this.#render();
    this.#paint();
  }

  /** Textes fixes du gabarit (boutons, titre des anecdotes). */
  #applyTexts() {
    const t = this.texts;
    const ui = this.#ui;
    ui.tipTitle.textContent = t.tipTitle;
    ui.retry.textContent = t.retry;
    ui.dismiss.textContent = t.dismiss;
    ui.cancel.setAttribute("aria-label", t.cancel);
    ui.cancel.title = t.cancel;
  }

  /** Texte d'état, boutons visibles, accessibilité. */
  #render() {
    const t = this.texts;
    const ui = this.#ui;
    const drink = this.#drink;
    const state = this.state;
    let label: string;
    if (state === "spilled") label = this.getAttribute("error-label") ?? t.error;
    else if (state === "ready" || state === "serving")
      label =
        this.getAttribute("ready-label") ??
        readyText(drink, t, !this.#textsOverride?.drinks?.[drink.id]);
    else label = this.getAttribute("label") ?? stepLabel(drink, this.#shown / 100, t.steps);
    if (ui.label.textContent !== label) ui.label.textContent = label;

    const rounded = Math.round(this.#target);
    ui.progressbar.setAttribute("aria-valuenow", String(rounded));
    ui.progressbar.setAttribute("aria-valuetext", `${rounded} %, ${drinkName(drink, t)}`);
    ui.action.textContent = this.getAttribute("action-label") ?? t.action;
    ui.action.hidden = !(state === "ready" && !this.hasAttribute("no-action"));
    const choosing = state === "spilled" && this.#retryChoice !== undefined;
    ui.retry.hidden = !choosing;
    ui.dismiss.hidden = !choosing;
    ui.cancel.hidden = !(state === "brewing" && this.#canCancel);
  }

  /** Dessin SVG : liquide, filets, écran, finition, sucre. */
  #paint() {
    const ui = this.#ui;
    const drink = this.#drink;
    const state = this.state;
    const served = state === "ready" || state === "serving";
    const spilling = state === "spilled" && this.#spill !== undefined;
    const angle = spilling ? this.#spillAngle : state === "spilled" ? -90 : 0;
    const fraction = this.#shown / 100;

    // verre (incliné pendant le renversement) et liquide en bandes horizontales
    const transform = angle ? `rotate(${angle} ${PIVOT[0]} ${PIVOT[1]})` : "";
    ui.glassGroup.setAttribute("transform", transform);
    ui.glassClip.setAttribute("transform", transform);
    const volume = spilling
      ? (this.#spill?.volume ?? 0)
      : state === "spilled"
        ? 0
        : volumeOf(drink, fraction);
    const { bands, surfaceY, surfaceKind } = liquidBands(drink, volume, angle);
    const parts = bands.map(
      (b) =>
        `<rect x="0" y="${b.top}" width="300" height="${b.bottom - b.top + 0.4}" fill="${LAYER_COLOR[b.kind]}"/>`,
    );
    if (!angle && volume > 0.5) {
      const color =
        surfaceKind === "coffee"
          ? "color-mix(in srgb, var(--litha-coffee), #fff 15%)"
          : LAYER_COLOR[surfaceKind];
      parts.push(
        `<ellipse cx="${GLASS.cx}" cy="${surfaceY}" rx="${halfWidthAt(surfaceY)}" ry="2.6" fill="${color}"/>`,
      );
    }
    ui.liquid.innerHTML = parts.join("");
    this.#surface = { y: surfaceY, kind: surfaceKind };
    ui.spillStream.style.stroke = STREAM_COLOR[surfaceKind];
    ui.puddle.style.fill = LAYER_COLOR[dominantKind(drink)];
    ui.liquidClip.setAttribute("y", String(surfaceY));
    ui.liquidClip.setAttribute("height", String(Math.max(0, GLASS.bottom - surfaceY)));

    // filets qui sortent du bec, jusqu'à la surface
    const pouring = pouringLayer(drink, Math.min(this.#target, 99.9) / 100);
    for (const stream of ui.streams) {
      stream.setAttribute("y2", String(surfaceY));
      stream.style.stroke = STREAM_COLOR[pouring?.kind ?? "coffee"];
    }

    // écran rond
    const t = this.texts;
    ui.ring.setAttribute("stroke-dashoffset", String(RING_LENGTH * (1 - fraction)));
    ui.screenCup.style.setProperty("--fill", String(fraction));
    fitName(ui.screenName, drinkName(drink, t));
    const value =
      state === "spilled" ? t.screenError : served ? t.screenReady : `${Math.round(this.#shown)} %`;
    fitText(ui.screenValue, value, 17, 76);

    // finition sur le dessus (latte art, cacao…), une fois la boisson prête
    const kind: ArtKind | "" = served ? artFor(drink, this.getAttribute("theme")) : "";
    if (ui.art.dataset.kind !== kind) {
      ui.art.dataset.kind = kind;
      ui.art.innerHTML = kind ? ART[kind] : "";
    }
    if (kind) ui.art.setAttribute("transform", `translate(${GLASS.cx} ${surfaceY})`);

    this.#paintSugar(fraction);
  }

  /** Morceaux de sucre sur l'écran, et chute dans le verre aux moments prévus. */
  #paintSugar(fraction: number) {
    const sugar = clamp(Math.round(Number(this.getAttribute("sugar")) || 0), 0, 3);
    this.#ui.screenSugar.forEach((icon, i) => {
      icon.style.display = i < sugar ? "" : "none";
      icon.setAttribute("x", String(GLASS.cx - 5 + (i - (sugar - 1) / 2) * 12));
    });
    const nextAt = SUGAR_AT[this.#sugarDropped];
    if (this.state !== "brewing" || this.#sugarDropped >= sugar || nextAt === undefined) return;
    if (fraction < nextAt) return;
    this.#sugarDropped += 1;
    pulseScreenSugar(this.#ui.screenSugar[this.#sugarDropped - 1]);
    if (!prefersReducedMotion()) dropSugar(this.#sugarScene, this.#sugarDropped);
  }
}

/** La fenêtre est affichée en modale (`:modal` n'existe pas dans tous les environnements). */
function isModal(dialog: HTMLDialogElement): boolean {
  try {
    return dialog.matches(":modal");
  } catch {
    return true;
  }
}

/** Promesse rejetée (avec la raison de l'annulation) quand le signal est annulé. */
function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
  );
}
