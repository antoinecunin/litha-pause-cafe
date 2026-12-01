import { afterEach, describe, expect, it, vi } from "vitest";
import { brew, type LithaCoffeeLoader } from "../src/index";

const mount = (attrs: Record<string, string> = {}) => {
  const el = document.createElement("litha-coffee-loader") as LithaCoffeeLoader;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
};
const shadow = (el: LithaCoffeeLoader) => el.shadowRoot as ShadowRoot;

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("<litha-coffee-loader>", () => {
  it("est enregistré comme custom element", () => {
    expect(customElements.get("litha-coffee-loader")).toBeDefined();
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

  it("simule la progression sans jamais dépasser le plafond", () => {
    vi.useFakeTimers();
    const el = mount({ open: "" });
    vi.advanceTimersByTime(60_000);
    expect(el.level).toBeGreaterThan(80);
    expect(el.level).toBeLessThan(93);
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
    expect(tip?.textContent).toContain("Le saviez-vous ?");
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
    expect(document.querySelector("litha-coffee-loader")).not.toBeNull();
    vi.advanceTimersByTime(2000);
    expect(document.querySelector("litha-coffee-loader")).toBeNull();
  });
});
