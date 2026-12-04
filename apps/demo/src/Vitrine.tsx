import type { LithaCoffeeLoader as LoaderElement } from "litha-pause-cafe";
import { LithaCoffeeLoader, type LithaCoffeeLoaderProps } from "litha-pause-cafe/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const STEP_MS = 250;
const STEP = 2;
const READY_MS = 5000;

/** Pose la fenêtre du composant dans la page ; `.paused` fige ses animations. */
const IN_PAGE = `
  dialog { display: block; position: relative; inset: auto; width: 100%; max-width: none; max-height: none;
    margin: 0; padding: 28px 20px 18px; animation: none !important; box-shadow: 0 10px 40px rgb(0 0 0 / 0.1); transition: background 0.4s; }
  .footer { display: none; }
  .cup, .chocolates { transition: opacity 0.4s; }
  :host(.paused) * { animation-play-state: paused !important; }
`;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

type Props = Pick<LithaCoffeeLoaderProps, "drink" | "sugar" | "lang" | "theme" | "style">;

/**
 * Le vrai composant, posé dans la page au lieu d'une fenêtre, qui prépare une boisson en boucle.
 * Décoratif : inerte et ignoré des lecteurs d'écran. En pause hors écran, onglet caché, ou quand un
 * vrai loader est ouvert ; boisson prête et immobile si les animations sont réduites.
 */
export function Vitrine(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const loader = useRef<LoaderElement>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(reducedMotion.matches);

  useLayoutEffect(() => {
    const root = loader.current?.shadowRoot;
    const dialog = root?.querySelector("dialog");
    if (!root || !dialog) return;
    dialog.showModal = () => dialog.setAttribute("open", "");
    const style = document.createElement("style");
    style.textContent = IN_PAGE;
    root.append(style);
    setOpen(true);
    return () => style.remove();
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let visible = true;
    const others = new Set<EventTarget>();
    const update = () => setPaused(!visible || document.hidden || others.size > 0);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      update();
    });
    observer.observe(el);
    const onLoader = (e: Event) => {
      if (!e.target || e.target === loader.current) return;
      if (e.type === "litha-open") others.add(e.target);
      else others.delete(e.target);
      update();
    };
    const onMotion = () => setStill(reducedMotion.matches);
    document.addEventListener("visibilitychange", update);
    document.addEventListener("litha-open", onLoader);
    document.addEventListener("litha-close", onLoader);
    reducedMotion.addEventListener("change", onMotion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("litha-open", onLoader);
      document.removeEventListener("litha-close", onLoader);
      reducedMotion.removeEventListener("change", onMotion);
    };
  }, []);

  useEffect(() => {
    if (still) {
      setProgress(100);
      return;
    }
    if (paused || !open) return;
    const timer = ready
      ? setTimeout(() => setOpen(false), READY_MS)
      : setTimeout(() => setProgress(Math.min(100, progress + STEP)), STEP_MS);
    return () => clearTimeout(timer);
  }, [still, paused, open, ready, progress]);

  const restart = () => {
    setReady(false);
    setProgress(0);
    setOpen(true);
  };

  return (
    <div ref={frame} className="vitrine-cadre" aria-hidden="true" inert>
      <LithaCoffeeLoader
        {...props}
        ref={loader}
        className={paused ? "vitrine paused" : "vitrine"}
        open={open}
        progress={progress}
        noAction
        tips={false}
        onReady={() => setReady(true)}
        onClose={restart}
      />
    </div>
  );
}
