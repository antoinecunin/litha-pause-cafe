import {
  type CSSProperties,
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { type LithaPauseCafe as LoaderElement, TAG_NAME, type TextsOverride } from "./index";

export { brew } from "./index";

export interface LithaPauseCafeProps {
  /** Affiche la fenêtre. */
  open?: boolean;
  /** Progression réelle 0-100 ; omise ou `null` = durée inconnue. */
  progress?: number | null;
  /** Passe à l'état « café prêt ». */
  done?: boolean;
  /** Boisson : ristretto, espresso, lungo, cappuccino, latte-macchiato, chocolat, random. */
  drink?: string;
  /** Nombre de sucres (0-3). */
  sugar?: number;
  label?: string;
  errorLabel?: string;
  /** Messages affichés pendant l'attente (défaut : humour et anecdotes Litha), `false` pour aucun. */
  tips?: readonly string[] | false;
  /** Propose « Annuler » après `cancelAfter` ms (défaut 8000) ; appelle `onCancel`. */
  cancelable?: boolean;
  cancelAfter?: number;
  onCancel?: () => void;
  /** Langue : `fr` ou `en` (défaut : celle de la page, sinon français). */
  lang?: string;
  /** Remplace n'importe quel texte (étapes, boutons, noms des boissons, anecdotes…). */
  texts?: TextsOverride;
  /** Ambiance sonore (désactivée par défaut), avec un bouton pour la couper. */
  sound?: boolean;
  /** Thème visuel : `noel`. */
  theme?: "noel";
  readyLabel?: string;
  actionLabel?: string;
  autoClose?: number;
  noAction?: boolean;
  onReady?: () => void;
  onClose?: () => void;
  className?: string;
  style?: CSSProperties & Record<`--litha-${string}`, string>;
}

/**
 * Surcouche React de `<litha-pause-cafe>`.
 * Les propriétés sont appliquées via une ref : compatible React 18 et 19.
 */
export const LithaPauseCafe = forwardRef<LoaderElement | null, LithaPauseCafeProps>(
  function LithaPauseCafe(props, forwardedRef) {
    const { open, progress, done, tips, texts, onReady, onClose, onCancel, className, style } =
      props;
    const ref = useRef<LoaderElement | null>(null);
    useImperativeHandle(forwardedRef, () => ref.current as LoaderElement, []);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      el.progress = progress ?? null;
    }, [progress]);

    useEffect(() => {
      const el = ref.current;
      if (el) el.tips = tips || undefined;
    }, [tips]);

    useEffect(() => {
      if (ref.current) ref.current.texts = texts;
    }, [texts]);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      if (open) el.show();
      else void el.close();
    }, [open]);

    useEffect(() => {
      if (done && open) ref.current?.complete();
    }, [done, open]);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      const ready = () => onReady?.();
      const close = () => onClose?.();
      const cancel = () => onCancel?.();
      el.addEventListener("litha-cancel", cancel);
      el.addEventListener("litha-ready", ready);
      el.addEventListener("litha-close", close);
      return () => {
        el.removeEventListener("litha-ready", ready);
        el.removeEventListener("litha-close", close);
        el.removeEventListener("litha-cancel", cancel);
      };
    }, [onReady, onClose, onCancel]);

    // l'élément pose lui-même son attribut `state`, parfois avant l'hydratation d'une page rendue côté serveur
    const attrs: Record<string, unknown> = { ref, style, suppressHydrationWarning: true };
    if (className) attrs.class = className; // `class` : React 18 n'y traduit pas `className`
    if (props.lang) attrs.lang = props.lang;
    if (props.label) attrs.label = props.label;
    if (props.readyLabel) attrs["ready-label"] = props.readyLabel;
    if (props.actionLabel) attrs["action-label"] = props.actionLabel;
    if (props.errorLabel) attrs["error-label"] = props.errorLabel;
    if (props.drink) attrs.drink = props.drink;
    if (props.sugar) attrs.sugar = String(props.sugar);
    if (props.theme) attrs.theme = props.theme;
    if (props.sound) attrs.sound = "";
    if (tips === false) attrs["no-tips"] = "";
    if (props.cancelable) attrs.cancelable = "";
    if (props.cancelAfter !== undefined) attrs["cancel-after"] = String(props.cancelAfter);
    if (props.autoClose !== undefined) attrs["auto-close"] = String(props.autoClose);
    if (props.noAction) attrs["no-action"] = "";
    return createElement(TAG_NAME, attrs);
  },
);
