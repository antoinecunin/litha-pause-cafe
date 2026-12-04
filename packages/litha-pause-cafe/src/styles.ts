/**
 * Styles du shadow DOM. Personnalisation publique via les variables CSS --litha-*
 * (sur l'élément) et via ::part(dialog|stage|machine|label|tip|action|retry|dismiss|cancel|sound).
 */
export const styles = /* css */ `
:host {
  --litha-accent: #006638;
  --litha-accent-contrast: #fff;
  --litha-surface: #fbf7f1;
  --litha-text: #1d2a22;
  --litha-backdrop: rgb(10 25 16 / 0.55);
  --litha-radius: 24px;
  --litha-size: 280px;
  --litha-font: Poppins, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  /* une seule couleur suffit pour repeindre la machine : les nuances en découlent */
  --litha-metal: #c9cdd2;
  --litha-metal-light: color-mix(in srgb, var(--litha-metal), #fff 68%);
  --litha-metal-dark: color-mix(in srgb, var(--litha-metal), #000 23%);
  --litha-metal-shadow: color-mix(in srgb, var(--litha-metal), #000 44%);
  --litha-screen: #0c0d0f;
  --litha-screen-ui: #f5c400;
  --litha-coffee: #2b160c;
  --litha-crema: #c98a45;
  --litha-milk: #f3ead9;
  --litha-foam: #fffaf0;
  --litha-chocolate: #4a2412;
  display: contents;
}
/* thème de Noël : nuit d'hiver, neige, bonnet */
:host([theme="noel"]) {
  --litha-accent: #c62f3b;
  --litha-surface: #10291d;
  --litha-text: #f6f1e7;
  --litha-backdrop: rgb(4 16 10 / 0.7);
}

dialog {
  border: none;
  padding: 22px 26px 22px;
  border-radius: var(--litha-radius);
  background: var(--litha-surface);
  color: var(--litha-text);
  font-family: var(--litha-font);
  box-shadow: 0 30px 80px rgb(0 0 0 / 0.35);
  text-align: center;
  pointer-events: auto; /* la page peut les couper sur une zone en chargement, et nous en hériterions */
  width: min(94vw, calc(var(--litha-size) + 90px));
  box-sizing: border-box;
  overflow: visible;
  /* haut fixe plutôt que centré : un texte plus long agrandit la fenêtre vers le bas, la machine ne bouge pas */
  margin-block: max(8px, calc(50dvh - 255px)) auto;
}
/* la fenêtre reçoit le focus tant qu'aucun bouton n'est affiché : pas de contour (WebKit en dessine un) */
dialog:focus { outline: none; }
dialog[open] { animation: pop-in 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.25); }
:host([leaving]) dialog { animation: pop-out 0.22s ease-in forwards; }
:host([state="serving"]) dialog { animation: pop-out 0.3s 0.45s ease-in forwards; }
:host([leaving]) dialog::backdrop, :host([state="serving"]) dialog::backdrop { animation: fade-out 0.3s 0.4s forwards; }
dialog::backdrop { background: var(--litha-backdrop); backdrop-filter: blur(var(--litha-backdrop-blur, 3px)); }
:host([state="ready"]) dialog::backdrop { cursor: pointer; }

/* écran bas (téléphone couché) : la machine rétrécit pour que les boutons restent visibles */
.stage { position: relative; z-index: 1; width: min(var(--litha-size), max(110px, 70dvh - 130px)); max-width: 100%; margin: 0 auto 10px; }
.machine { width: 100%; height: auto; display: block; overflow: visible; }
:host([theme="noel"]) .stage { margin-top: 30px; }

/* neige (thème noel) */
.snow { display: none; container-type: size; position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
:host([theme="noel"]) .snow { display: block; }
.snow i {
  position: absolute; top: -8px; left: var(--x); width: var(--s); height: var(--s); border-radius: 50%;
  background: #fff; opacity: 0.8; animation: snow var(--d) var(--delay) linear infinite;
}
.label, .footer { position: relative; z-index: 1; }

.label { margin: 0 0 8px; font-size: 1.05rem; font-weight: 600; min-height: 1.5em; text-wrap: balance; overflow-wrap: anywhere; }
/* zone du bas, hauteur fixe : anecdote pendant l'attente, boutons ensuite (la fenêtre ne saute pas) */
.footer { min-height: 50px; display: grid; place-items: center; }
.footer > * { grid-area: 1 / 1; }
.tip { margin: 0; max-width: 34ch; text-wrap: pretty; overflow-wrap: anywhere; font-size: 0.8rem; line-height: 1.35; color: color-mix(in srgb, var(--litha-text) 85%, var(--litha-surface)); }
.tip[hidden] { display: none; }
.tip-title { font-weight: 700; color: var(--litha-accent); }
:host([theme="noel"]) .tip-title { color: #f3b8bd; }
.buttons { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; max-width: 100%; }
.action.secondary { background: transparent; color: var(--litha-text); box-shadow: inset 0 0 0 2px currentColor; }
.corner {
  position: absolute; z-index: 1; top: 10px; width: 34px; height: 34px; padding: 7px; border: none;
  border-radius: 50%; background: transparent; color: var(--litha-text); opacity: 0.55; cursor: pointer;
  animation: fade-in 0.4s;
}
.cancel { right: 10px; }
.sound { left: 10px; }
.sound.muted .sound-on, .sound:not(.muted) .sound-off { display: none; }
.corner:hover { opacity: 1; background: rgb(127 127 127 / 0.15); }
.corner:focus-visible { outline: 2px solid var(--litha-accent); opacity: 1; }
.corner[hidden] { display: none; }
.corner svg { display: block; width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.action {
  font: inherit; font-weight: 600; padding: 11px 24px; border-radius: 999px; border: none; cursor: pointer;
  background: var(--litha-accent); color: var(--litha-accent-contrast);
  max-width: 100%; text-wrap: balance; overflow-wrap: anywhere;
  transition: transform 0.15s, box-shadow 0.15s;
}
.action:hover { transform: translateY(-1px); box-shadow: 0 8px 18px rgb(0 0 0 / 0.2); }
.action:focus-visible { outline: 3px solid var(--litha-accent); outline-offset: 3px; }
.action[hidden] { display: none; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* ---------- SVG ---------- */
.shadow { fill: rgb(0 0 0 / 0.16); }
.shine { fill: rgb(255 255 255 / 0.6); }
.seam { stroke: rgb(0 0 0 / 0.12); stroke-width: 1.5; }
.screen { fill: var(--litha-screen); }
.ring-track { fill: none; stroke: rgb(255 255 255 / 0.08); stroke-width: 3; }
.ring { fill: none; stroke: var(--litha-screen-ui); stroke-width: 3.5; stroke-linecap: round; transition: stroke 0.3s; }
/* durée inconnue : un arc qui tourne, sans valeur */
.ring.busy { stroke-dasharray: 95 257; stroke-dashoffset: 0; transform-origin: 141px 108px; transform: rotate(-90deg); animation: spin 1.8s linear infinite; }
.screen-glare { fill: none; stroke: rgb(255 255 255 / 0.1); stroke-width: 7; stroke-linecap: round; }
.screen-name { fill: #fff; font: 600 13px var(--litha-font); }
.screen-value { fill: var(--litha-screen-ui); font: 700 17px var(--litha-font); font-variant-numeric: tabular-nums; }
.cup-outline { fill: none; stroke: #fff; stroke-width: 1.6; stroke-linejoin: round; }
.cup-fill { fill: var(--litha-crema); transform-box: fill-box; transform-origin: bottom; transform: scaleY(var(--fill, 0)); }
.hopper-back { fill: rgb(60 40 28 / 0.28); }
.hopper { fill: rgb(255 255 255 / 0.1); stroke: var(--litha-metal-dark); stroke-width: 1.5; }
.hopper-shine { stroke: rgb(255 255 255 / 0.55); stroke-width: 3; stroke-linecap: round; }
.hopper-lid { fill: #1b1c1f; }
#bean ellipse { fill: #54301b; stroke: #2b160c; stroke-width: 0.8; }
#bean path { fill: none; stroke: #2b160c; stroke-width: 1.1; stroke-linecap: round; }
:host([state="brewing"]) .grinding { animation: shake 0.16s linear infinite; }
.head { fill: #1b1c1f; }
.head-shine { fill: rgb(255 255 255 / 0.12); }
.spout-ring { fill: none; stroke: url(#g-chrome); stroke-width: 4.5; }
.grill line { stroke: rgb(0 0 0 / 0.3); stroke-width: 2; stroke-linecap: round; }
.puddle { opacity: 0.9; }
.spill-stream { fill: none; stroke-linecap: round; }
.drip { transform-box: fill-box; transform-origin: center; }
.splash { stroke: rgb(0 0 0 / 0.25); stroke-width: 0.4; }

.stream { stroke-width: 2.6; stroke-linecap: round; stroke-dasharray: 7 4; opacity: 0; transition: opacity 0.15s; }
:host([state="brewing"]) .stream { opacity: 0.95; animation: flow 0.4s linear infinite; }

.glass { fill: rgb(255 255 255 / 0.07); stroke: rgb(255 255 255 / 0.9); stroke-width: 1.6; stroke-linejoin: round; }
.glass-inner { fill: none; stroke: rgb(255 255 255 / 0.35); stroke-width: 1; }
.glass-shine { stroke: rgb(255 255 255 / 0.55); stroke-width: 2.5; stroke-linecap: round; fill: none; }
.glass-logo { fill: rgb(255 255 255 / 0.95); filter: drop-shadow(0 0 0.7px rgb(0 0 0 / 0.55)); }
.screen-sugar use { transform-box: view-box; }

/* sortie : on vous tend le verre (il s'approche et disparaît), les chocolats suivent */
.cup, .chocolates { transform-box: view-box; transform-origin: 160px 300px; }
:host([state="serving"]) .cup, :host([state="serving"]) .chocolates {
  transform: translateY(26px) scale(1.7); opacity: 0;
  transition: transform 0.55s cubic-bezier(0.3, 0, 0.25, 1), opacity 0.3s 0.25s;
}
:host([state="serving"]) .steam { opacity: 0; transition: opacity 0.2s; }

.bubbles circle { fill: rgb(255 255 255 / 0.35); opacity: 0; }
:host([state="brewing"]) .bubbles circle { animation: bubble 1.6s ease-in infinite; }
.bubbles circle:nth-child(2) { animation-delay: 0.4s !important; }
.bubbles circle:nth-child(3) { animation-delay: 0.9s !important; }
.bubbles circle:nth-child(4) { animation-delay: 1.2s !important; }

.art .stroke { fill: none; stroke: var(--litha-crema); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round;
  stroke-dasharray: 80; stroke-dashoffset: 80; animation: draw 0.9s 0.2s ease-out forwards; }
.art .tiger { stroke: color-mix(in srgb, var(--litha-coffee), var(--litha-crema) 35%); stroke-width: 1.1; opacity: 0.7; }
.art .crema-disc { fill: var(--litha-crema); }
.art .heart { fill: var(--litha-foam); animation-delay: 0.5s !important; }
.art .spot { fill: color-mix(in srgb, var(--litha-crema), var(--litha-coffee) 25%); filter: blur(0.6px); }
.art .cocoa { fill: #5a2f17; }
.art .marshmallow { stroke: rgb(0 0 0 / 0.12); stroke-width: 0.3; }
.art .grow { transform-box: fill-box; transform-origin: center; animation: grow 1.2s 0.15s cubic-bezier(0.2, 0.8, 0.3, 1) backwards; }
.art .fall { animation: sprinkle 0.5s calc(0.15s + var(--i) * 35ms) ease-in backwards; }

.sugar-cube { transform-box: view-box; filter: drop-shadow(0 0.6px 0.6px rgb(0 0 0 / 0.35)); }
.ripple { fill: none; stroke: var(--litha-crema); stroke-width: 1.1; }

.steam { filter: drop-shadow(0 0 1.2px rgb(40 50 60 / 0.55)); }
.steam path { fill: none; stroke: rgb(255 255 255 / 0.95); stroke-width: 2.6; stroke-linecap: round; opacity: 0; }
:host([state="ready"]) .steam path { animation: steam 2.6s ease-in-out infinite; }
:host([state="ready"]) .steam path:nth-child(2) { animation-delay: 0.7s; }
:host([state="ready"]) .steam path:nth-child(3) { animation-delay: 1.4s; }

/* bonnet de Noël */
.deco-noel { display: none; }
:host([theme="noel"]) .deco-noel { display: inline; }
.hat { fill: #c62f3b; }
.hat-shade { fill: rgb(0 0 0 / 0.14); }
.hat-fur { fill: #fbf7f1; stroke: rgb(0 0 0 / 0.08); }

/* renversé */
:host([state="spilled"]) .stream { opacity: 0; transition: none; }
:host([state="spilled"]) .ring { stroke: #ff5b4f; }
:host([state="spilled"]) .screen-value { fill: #ff5b4f; }
:host([state="ready"]) .ring, :host([state="serving"]) .ring { stroke: #3ddc84; }
:host([state="ready"]) .screen-value, :host([state="serving"]) .screen-value { fill: #3ddc84; }

@keyframes spin { to { transform: rotate(270deg); } }
@keyframes shake { 25% { transform: translate(0.7px, 0.5px); } 75% { transform: translate(-0.7px, 0.9px); } }
@keyframes flow { to { stroke-dashoffset: -11; } }
@keyframes bubble { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-40px); } }
@keyframes steam { 0% { opacity: 0; transform: translateY(6px); } 40% { opacity: 0.75; } 100% { opacity: 0; transform: translateY(-14px); } }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes grow { from { transform: scale(0.1); opacity: 0.4; } }
@keyframes sprinkle { from { transform: translateY(-16px); opacity: 0; } }
@keyframes snow { from { transform: translate(0, 0); } 50% { transform: translate(8px, 50cqh); } to { transform: translate(-4px, 105cqh); } }
@keyframes pop-out { to { opacity: 0; transform: scale(0.94) translateY(6px); } }
@keyframes fade-out { to { opacity: 0; } }
@keyframes fade-in { from { opacity: 0; } }
@keyframes pop-in { from { opacity: 0; transform: scale(0.92) translateY(10px); } }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
  :host([state="brewing"]) .stream { opacity: 0.95; }
  :host([state="ready"]) .steam path { opacity: 0.6; }
  .art .stroke { stroke-dashoffset: 0; }
  .snow i { top: calc(var(--x) * 0.9); }
}
`;
