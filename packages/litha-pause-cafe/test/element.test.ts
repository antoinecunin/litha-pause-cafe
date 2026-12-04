import { afterEach, describe, expect, it, vi } from "vitest";
import { findDrink } from "../src/drinks";
import { brew, type LithaPauseCafe, type TextsOverride } from "../src/index";
import { stepLabel } from "../src/texts";

const mount = (attrs: Record<string, string> = {}) => {
  const el = document.createElement("litha-pause-cafe") as LithaPauseCafe;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
};
const shadow = (el: LithaPauseCafe) => el.shadowRoot as ShadowRoot;

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("<litha-pause-cafe>", () => {
  it("est enregistré comme custom element", () => {
    expect(customElements.get("litha-pause-cafe")).toBeDefined();
  });

  it("est fermé par défaut", () => {
    const el = mount();
    expect(el.state).toBe("closed");
    expect(shadow(el).querySelector("dialog")?.open).toBe(false);
  });

  it("s'ouvre via l'attribut open et passe en préparation", () => {
    const el = mount({ open: "", progress: "30" });
    expect(el.state).toBe("brewing");
    expect(el.level).toBe(30);
  });

  it("borne la progression entre 0 et 100", () => {
    const el = mount();
    el.progress = 250;
    expect(el.progress).toBe(100);
    el.progress = -5;
    expect(el.progress).toBe(0);
  });

  it("expose une progressbar accessible", () => {
    const el = mount({ open: "", progress: "42" });
    const bar = shadow(el).querySelector("[role=progressbar]");
    expect(bar?.getAttribute("aria-valuenow")).toBe("42");
  });

  it("passe à « prêt » une fois le verre plein et émet litha-ready une seule fois", async () => {
    const el = mount({ open: "", progress: "0" });
    const onReady = vi.fn();
    el.addEventListener("litha-ready", onReady);
    el.progress = 100;
    el.complete();
    await vi.waitFor(() => expect(el.state).toBe("ready"));
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(shadow(el).querySelector<HTMLButtonElement>(".action")?.hidden).toBe(false);
  });

  it("simule une progression qui ralentit sans s'arrêter ni atteindre 100 %", () => {
    vi.useFakeTimers();
    const el = mount({ open: "" });
    vi.advanceTimersByTime(3000);
    expect(el.level).toBeGreaterThan(45);
    expect(el.level).toBeLessThan(55);
    vi.advanceTimersByTime(27_000);
    const at30s = el.level;
    expect(at30s).toBeGreaterThan(88);
    vi.advanceTimersByTime(30_000);
    expect(el.level).toBeGreaterThan(at30s + 2);
    vi.advanceTimersByTime(120_000);
    expect(el.level).toBeGreaterThan(97);
    expect(el.level).toBeLessThan(99);
    expect(el.state).toBe("brewing");
  });

  it("ferme et émet litha-close", async () => {
    vi.useFakeTimers();
    const el = mount({ open: "", progress: "50" });
    const onClose = vi.fn();
    el.addEventListener("litha-close", onClose);
    el.complete();
    const closed = el.close();
    vi.advanceTimersByTime(1000);
    await closed;
    expect(el.state).toBe("closed");
    expect(el.hasAttribute("open")).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("track() suit un tableau de promesses", async () => {
    const el = mount({ "no-action": "" });
    const levels: number[] = [];
    el.addEventListener("litha-progress", (e) => levels.push(e.detail.progress));
    const result = await el.track([Promise.resolve(1), Promise.resolve(2)]);
    expect(result).toEqual([1, 2]);
    await vi.waitFor(() => expect(el.state).toBe("ready"));
    expect(levels).toContain(50);
  });

  it("un tableau de promesses garde le type de chaque résultat", async () => {
    const [name, orders] = await brew([Promise.resolve("Ada"), Promise.resolve([1, 2])]);
    // vérifié par `pnpm typecheck` : sans types distincts, ces appels ne compilent pas
    expect(name.toUpperCase()).toBe("ADA");
    expect(orders.length).toBe(2);
  });

  it("track() renverse le verre, ferme et relance l'erreur", async () => {
    vi.useFakeTimers();
    const el = mount();
    const onSpill = vi.fn();
    el.addEventListener("litha-spill", onSpill);
    const run = el.track(Promise.reject(new Error("boom")));
    const assertion = expect(run).rejects.toThrow("boom");
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
    expect(onSpill).toHaveBeenCalledTimes(1);
    expect(el.state).toBe("closed");
  });

  it("affiche la boisson demandée sur l'écran et l'étape en cours", () => {
    const el = mount({ open: "", drink: "cappuccino" });
    expect(el.drink).toBe("cappuccino");
    expect(shadow(el).querySelector(".screen-name")?.textContent).toBe("Cappuccino");
    expect(shadow(el).querySelector(".label")?.textContent).toBe("Mouture des grains…");
  });

  it("n'a pas de flèches pour changer de boisson", () => {
    const el = mount({ open: "" });
    expect(shadow(el).querySelector("[aria-label*='Boisson']")).toBeNull();
  });

  it("affiche une anecdote Litha si l'attente dure", () => {
    vi.useFakeTimers();
    const el = mount({ open: "" });
    const tip = shadow(el).querySelector<HTMLElement>(".tip");
    expect(tip?.hidden).toBe(true);
    vi.advanceTimersByTime(4000);
    expect(tip?.hidden).toBe(false);
    expect(tip?.textContent).toContain("Le saviez-vous\u202f?");
  });

  it("alterne humour et anecdotes ; des anecdotes personnalisées remplacent les deux", () => {
    vi.useFakeTimers();
    const el = mount({ open: "" });
    const text = () => shadow(el).querySelector(".tip-text")?.textContent;
    const title = () => shadow(el).querySelector<HTMLElement>(".tip-title");
    vi.advanceTimersByTime(2600);
    expect(el.texts.jokes).toContain(text());
    expect(title()?.hidden).toBe(true);
    vi.advanceTimersByTime(6000);
    expect(el.texts.tips).toContain(text());
    expect(title()?.hidden).toBe(false);

    const custom = mount();
    custom.texts = { tips: ["La mienne."] };
    expect(custom.texts.jokes).toEqual([]);
  });

  it("ouvert à 100 %, devient prêt une seule fois", async () => {
    const el = mount({ progress: "100" });
    const onReady = vi.fn();
    el.addEventListener("litha-ready", onReady);
    el.show();
    await vi.waitFor(() => expect(el.state).toBe("ready"), { timeout: 4000 });
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("durée inconnue : ni pourcentage à l'écran, ni aria-valuenow", () => {
    const el = mount({ open: "" });
    const bar = shadow(el).querySelector("[role=progressbar]");
    expect(shadow(el).querySelector(".screen-value")?.textContent).toBe("En cours…");
    expect(bar?.hasAttribute("aria-valuenow")).toBe(false);
    el.progress = 30;
    expect(bar?.getAttribute("aria-valuenow")).toBe("30");
  });

  it("une fonction peut donner sa progression réelle, oubliée au chargement suivant", async () => {
    const el = mount({ "auto-close": "1" });
    const result = await el.track(async (_signal, report) => {
      report(40);
      expect(el.progress).toBe(40);
      report(100);
      expect(el.state).toBe("brewing"); // prêt seulement quand la promesse est tenue
      return "ok";
    });
    expect(result).toBe("ok");
    await vi.waitFor(() => expect(el.state).toBe("closed"), { timeout: 4000 });
    expect(el.progress).toBeNull();
  });

  it("propose « Réessayer » après une erreur et relance la tâche", async () => {
    vi.useFakeTimers();
    const el = mount();
    const task = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue("ok");
    const run = el.track(task);
    await vi.advanceTimersByTimeAsync(5000);
    expect(el.state).toBe("spilled");
    const retry = shadow(el).querySelector<HTMLButtonElement>(".retry");
    expect(retry?.hidden).toBe(false);
    retry?.click();
    await vi.advanceTimersByTimeAsync(5000);
    await expect(run).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("« Fermer » après une erreur relance l'erreur", async () => {
    vi.useFakeTimers();
    const el = mount();
    const run = el.track(() => Promise.reject(new Error("boom")));
    const assertion = expect(run).rejects.toThrow("boom");
    await vi.advanceTimersByTimeAsync(5000);
    shadow(el).querySelector<HTMLButtonElement>(".secondary")?.click();
    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
    expect(el.state).toBe("closed");
  });

  it("propose d'annuler une attente longue et interrompt la tâche", async () => {
    vi.useFakeTimers();
    const el = mount({ "cancel-after": "1000" });
    let signal: AbortSignal | undefined;
    const run = el.track((s) => {
      signal = s;
      return new Promise(() => {});
    });
    const assertion = expect(run).rejects.toMatchObject({ name: "AbortError" });
    const cancel = shadow(el).querySelector<HTMLButtonElement>(".cancel");
    expect(cancel?.hidden).toBe(true);
    await vi.advanceTimersByTimeAsync(1100);
    expect(cancel?.hidden).toBe(false);
    cancel?.click();
    await assertion;
    expect(signal?.aborted).toBe(true);
  });

  it("boisson inconnue : espresso par défaut", () => {
    const el = mount({ drink: "thé" });
    expect(el.drink).toBe("espresso");
  });

  it("affiche autant de sucres que demandé sur l'écran", () => {
    const el = mount({ open: "", sugar: "2" });
    const icons = [...shadow(el).querySelectorAll<SVGUseElement>(".screen-sugar use")];
    expect(icons.filter((i) => i.style.display !== "none")).toHaveLength(2);
  });

  it("brew() retire l'élément du DOM après fermeture", async () => {
    vi.useFakeTimers();
    const value = await brew(Promise.resolve("espresso"), { autoClose: 10 });
    expect(value).toBe("espresso");
    expect(document.querySelector("litha-pause-cafe")).not.toBeNull();
    vi.advanceTimersByTime(2000);
    expect(document.querySelector("litha-pause-cafe")).toBeNull();
  });

  describe("cas limites (relecture)", () => {
    it("complete() sur un élément hors du document ne le déclare pas prêt", () => {
      // sans animation, complete() annonce « prêt » immédiatement
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
      const el = document.createElement("litha-pause-cafe") as LithaPauseCafe;
      el.complete();
      expect(el.state).toBe("closed");
    });

    it("un cancel-after vide ou invalide garde le délai par défaut", () => {
      vi.useFakeTimers();
      for (const value of ["", "8s", "-5"]) {
        const el = mount({ open: "", cancelable: "", "cancel-after": value });
        vi.advanceTimersByTime(1000);
        expect(shadow(el).querySelector<HTMLButtonElement>(".cancel")?.hidden).toBe(true);
        vi.advanceTimersByTime(8000);
        expect(shadow(el).querySelector<HTMLButtonElement>(".cancel")?.hidden).toBe(false);
        el.remove();
      }
    });

    it("un renversement ne ferme pas le loader rouvert entre-temps", async () => {
      const el = mount({ open: "", progress: "50" });
      const spilled = el.spill();
      await vi.waitFor(() => expect(el.state).toBe("spilled"));
      await el.close();
      el.show();
      await spilled;
      expect(el.state).toBe("brewing");
    });
  });

  describe("fermeture et réouverture", () => {
    it("rouvert pendant sa fermeture, il prépare une nouvelle boisson", async () => {
      vi.useFakeTimers();
      const el = mount();
      const onClose = vi.fn();
      el.addEventListener("litha-close", onClose);
      for (const reopen of [
        () => el.show(),
        () => {
          el.open = false;
          el.open = true;
        },
      ]) {
        el.show();
        const closed = el.close();
        reopen();
        await closed;
        vi.advanceTimersByTime(2000);
        expect(el.state).toBe("brewing");
        expect(el.open).toBe(true);
      }
      expect(onClose).not.toHaveBeenCalled(); // un composant piloté par litha-close se refermerait
    });

    it("se ferme à chaque fois avec les animations réduites", async () => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
      const el = mount();
      for (let run = 0; run < 2; run++) {
        el.show();
        await el.close();
        expect(el.state).toBe("closed");
      }
    });

    it("le verre est plein quand c'est prêt, même avec les animations réduites", async () => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
      const el = mount({ open: "", progress: "60" });
      const fill = () =>
        shadow(el).querySelector<SVGElement>(".cup-fill")?.style.getPropertyValue("--fill");
      await vi.waitFor(() => expect(fill()).toBe("0.6"), { timeout: 4000 });
      el.complete();
      expect(fill()).toBe("1");
    });

    it("une progression modifiée pendant la fermeture ne relance rien", () => {
      vi.useFakeTimers();
      const el = mount({ open: "", progress: "40" });
      const onReady = vi.fn();
      el.addEventListener("litha-ready", onReady);
      void el.close();
      el.progress = null;
      el.progress = 100;
      el.progress = null;
      vi.advanceTimersByTime(3000);
      expect(el.state).toBe("closed");
      expect(el.level).toBe(0);
      expect(onReady).not.toHaveBeenCalled();
    });

    it("autoClose: 0 ferme dès que c'est prêt", async () => {
      vi.useFakeTimers();
      await brew(Promise.resolve(1), { autoClose: 0 });
      await vi.advanceTimersByTimeAsync(3000);
      expect(document.querySelector("litha-pause-cafe")).toBeNull();
    });

    it("un double clic sur « Annuler » n'annule qu'une fois", () => {
      const el = mount({ open: "", cancelable: "" });
      const onCancel = vi.fn();
      el.addEventListener("litha-cancel", onCancel);
      el.cancel();
      el.cancel();
      expect(onCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe("tâches et fenêtre", () => {
    it("une tâche finie après la fermeture ne rouvre rien et ne touche pas au chargement suivant", async () => {
      vi.useFakeTimers();
      const el = mount();
      const late = <T>(value: T, ms: number) =>
        new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
      const one = el.track(late(1, 1000));
      const all = el.track([late(2, 1000), late(3, 2000)]);
      const failing = el.track(() => late(0, 1000).then(() => Promise.reject(new Error("boom"))));
      const failed = expect(failing).rejects.toThrow("boom");
      const closed = el.close();
      await vi.advanceTimersByTimeAsync(500);
      await closed;
      await vi.advanceTimersByTimeAsync(700);
      expect(el.state).toBe("closed");
      el.show();
      await vi.advanceTimersByTimeAsync(3000);
      expect(el.state).toBe("brewing");
      expect(el.progress).toBeNull();
      expect(await one).toBe(1);
      expect(await all).toEqual([2, 3]);
      await failed;
    });

    it("deux track() de suite : la seconde tâche a droit à sa préparation", async () => {
      vi.useFakeTimers();
      const el = mount({ "auto-close": "3000" });
      await el.track([Promise.resolve(1)]);
      const second = el.track(new Promise((resolve) => setTimeout(resolve, 9000)));
      await vi.advanceTimersByTimeAsync(8000);
      expect(el.state).toBe("brewing");
      expect(el.progress).toBeNull();
      await vi.advanceTimersByTimeAsync(3000);
      await second;
      expect(el.state).toBe("ready");
    });
  });

  describe("retiré ou hors du document", () => {
    it("retiré du document, une tâche en erreur rejette quand même", async () => {
      vi.useFakeTimers();
      const boom = () => Promise.reject(new Error("boom"));
      const before = brew(() => new Promise((r) => setTimeout(r, 500)).then(boom));
      const beforeFails = expect(before).rejects.toThrow("boom");
      document.querySelector("litha-pause-cafe")?.remove();
      await vi.advanceTimersByTimeAsync(8000);
      await beforeFails;

      const during = brew(boom);
      const duringFails = expect(during).rejects.toThrow("boom");
      await vi.advanceTimersByTimeAsync(5000);
      const el = document.querySelector("litha-pause-cafe") as LithaPauseCafe;
      const elsewhere = document.createElement("div");
      document.body.append(elsewhere);
      elsewhere.append(el); // déplacé : le choix reste proposé
      await vi.advanceTimersByTimeAsync(1000);
      expect(shadow(el).querySelector<HTMLElement>(".retry")?.hidden).toBe(false);
      el.remove();
      await vi.advanceTimersByTimeAsync(1000);
      await duringFails;
    });

    it("fermé ou terminé avant son insertion, il ne s'ouvre pas ensuite", async () => {
      const closed = document.createElement("litha-pause-cafe") as LithaPauseCafe;
      closed.show();
      await closed.close();
      const container = document.createElement("div");
      await brew(Promise.resolve(1), { container });
      document.body.append(closed, container);
      expect(closed.state).toBe("closed");
      expect((container.firstChild as LithaPauseCafe).state).toBe("closed");
    });
  });

  describe("son", () => {
    /** Web Audio minimal : les nœuds et paramètres acceptent tout. */
    const fakeAudio = (broken: string[] = []) => {
      const contexts: { state: string }[] = [];
      const param = () => new Proxy({}, { get: () => () => {} });
      class Node {
        gain = param();
        frequency = param();
        connect = (to: unknown) => to;
        start() {}
        stop() {}
      }
      class Context {
        state = "running";
        currentTime = 0;
        sampleRate = 100;
        constructor() {
          contexts.push(this);
        }
        createBuffer = (_: number, length: number) => ({
          getChannelData: () => new Float32Array(length),
        });
        close = async () => {
          this.state = "closed";
        };
        resume() {}
      }
      const nodes = ["GainNode", "ConvolverNode", "AudioBufferSourceNode", "BiquadFilterNode"];
      for (const name of [...nodes, "OscillatorNode"]) vi.stubGlobal(name, Node);
      vi.stubGlobal("AudioContext", Context);
      for (const name of broken)
        vi.stubGlobal(
          name,
          class {
            constructor() {
              throw new Error("audio");
            }
          },
        );
      return contexts;
    };

    it("une erreur de Web Audio n'empêche pas le chargement", async () => {
      for (const broken of ["AudioContext", "ConvolverNode", "OscillatorNode"]) {
        const contexts = fakeAudio([broken]);
        const el = mount({ open: "", progress: "50", sound: "", "auto-close": "1" });
        expect(shadow(el).querySelector("dialog")?.open).toBe(true);
        el.complete();
        await vi.waitFor(() => expect(el.state).toBe("closed"), { timeout: 4000 });
        await vi.waitFor(() => expect(contexts.every((c) => c.state === "closed")).toBe(true));
      }
    });

    it("un loader retiré du document ne relance pas le son en finissant", async () => {
      const contexts = fakeAudio();
      const el = mount({ open: "", progress: "50", sound: "" });
      el.remove();
      el.complete();
      await vi.waitFor(() => expect(el.state).toBe("ready"));
      expect(contexts).toHaveLength(1);
    });

    it("couper le son le coupe dans tous les loaders ouverts", async () => {
      const contexts = fakeAudio();
      mount({ open: "", sound: "" });
      const button = shadow(mount({ open: "", sound: "" })).querySelector<HTMLElement>(".sound");
      button?.click();
      await vi.waitFor(() => expect(contexts.map((c) => c.state)).toEqual(["closed", "closed"]));
      button?.click(); // le choix vaut pour toute la page : on le remet
    });
  });

  describe("textes et langues", () => {
    const label = (el: LithaPauseCafe) => shadow(el).querySelector(".label")?.textContent;
    const stepLabelOf = (el: LithaPauseCafe, p: number) =>
      stepLabel(findDrink(el.drink), p, el.texts.steps);

    it("parle français par défaut et anglais si la page est en anglais", async () => {
      const fr = mount({ open: "", progress: "50", drink: "cappuccino" });
      fr.complete();
      await vi.waitFor(() => expect(label(fr)).toBe("Votre cappuccino est prêt\u202f!"));
      document.documentElement.lang = "en-GB";
      const en = mount({ open: "", progress: "50", drink: "chocolat" });
      en.complete();
      await vi.waitFor(() => expect(label(en)).toBe("Your hot chocolate is ready!"));
      expect(en.tips[0]).toBe(
        "Litha Espresso is France's first eco-roaster running on wood pellets.",
      );
      document.documentElement.lang = "";
    });

    it("suit l'attribut lang de l'élément, même ouvert", () => {
      const el = mount({ open: "", progress: "50" });
      const retry = shadow(el).querySelector(".retry");
      expect(retry?.textContent).toBe("Réessayer");
      el.setAttribute("lang", "en");
      expect(retry?.textContent).toBe("Try again");
      el.setAttribute("lang", "de");
      expect(retry?.textContent).toBe("Try again"); // langue non fournie : anglais
    });

    it("remplace n'importe quel texte, sans toucher aux autres", async () => {
      const el = mount({ drink: "cappuccino" });
      el.texts = {
        ready: "{drink} servi !",
        drinks: { cappuccino: "Cappu Litha" },
        steps: { grinding: "On moud…" },
      };
      el.progress = 0;
      el.show();
      expect(label(el)).toBe("On moud…");
      expect(shadow(el).querySelector(".cancel")?.getAttribute("aria-label")).toBe(
        "Annuler le chargement",
      );
      el.complete();
      // nom personnalisé : pas mis en minuscules
      await vi.waitFor(() => expect(label(el)).toBe("Cappu Litha servi !"));
      expect(shadow(el).querySelector(".screen-name")?.textContent).toBe("Cappu Litha");
    });

    it("un texte `undefined` garde le texte d'origine", async () => {
      const el = mount({ drink: "cappuccino", progress: "0" });
      const partial = { ready: undefined, tips: undefined, jokes: undefined };
      el.texts = partial as unknown as TextsOverride;
      el.show();
      expect(label(el)).toBe("Mouture des grains…");
      el.complete();
      await vi.waitFor(() => expect(label(el)).toBe("Votre cappuccino est prêt\u202f!"));
    });

    it("accepte une liste d'étapes répartie sur la progression", () => {
      const el = mount({ progress: "0" });
      el.texts = { steps: ["Connexion…", "Chargement…", "Finalisation…"] };
      el.show();
      expect(label(el)).toBe("Connexion…");
      el.progress = 50;
      el.complete();
      expect(stepLabelOf(el, 0.5)).toBe("Chargement…");
      expect(stepLabelOf(el, 0.99)).toBe("Finalisation…");
    });

    it("les attributs restent prioritaires sur les textes", () => {
      const el = mount({ open: "", "error-label": "Raté", lang: "en" });
      expect(el.texts.error).toBe("Oops… it all spilled!");
      el.setAttribute("label", "Chargement du menu");
      expect(label(el)).toBe("Chargement du menu");
    });

    it("l'annulation rejette avec le message de la langue", async () => {
      const el = mount({ lang: "en", cancelable: "" });
      const run = el.track(
        (signal) =>
          new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
      );
      el.cancel();
      await expect(run).rejects.toThrow("Loading cancelled");
    });
  });
});
