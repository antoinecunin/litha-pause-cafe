import { LOGO_PATHS, LOGO_VIEWBOX } from "./logo";

/**
 * Illustration de la machine Litha Espresso (inspirée des machines à écran rond installées par Litha),
 * avec le verre siglé. Les éléments dynamiques (liquide, filets, écran, sucre…) sont pilotés par element.ts
 * via les classes/ids ci-dessous. Toutes les couleurs passent par des variables CSS (styles.ts).
 */

/** Géométrie de l'intérieur du verre (unités SVG). */
export const GLASS = {
  cx: 141,
  top: 258,
  bottom: 322,
  /** demi-largeur intérieure en bas / en haut */
  halfBottom: 21,
  halfTop: 26,
} as const;

export const SCREEN = { cx: 141, cy: 108, ring: 56 } as const;

/** Coin inférieur gauche extérieur du verre : pivot quand il se renverse. */
export const PIVOT = [118, 331] as const;
/** Dessus de l'égouttoir et ses bords. */
export const TRAY = { top: 331, left: 28, right: 254 } as const;

/** Intérieur du verre (sens horaire), en coordonnées du verre debout. */
export const GLASS_POLY = [
  [GLASS.cx - GLASS.halfTop, GLASS.top],
  [GLASS.cx + GLASS.halfTop, GLASS.top],
  [GLASS.cx + GLASS.halfBottom, GLASS.bottom],
  [GLASS.cx - GLASS.halfBottom, GLASS.bottom],
] as const;

export const RING_LENGTH = 2 * Math.PI * SCREEN.ring;

const { cx, top, bottom, halfBottom, halfTop } = GLASS;
const hopper = `M${cx - 53} -22 H${cx + 53} L${cx + 45} 22 H${cx - 45} Z`;
const glassInner = `M${cx - halfTop} ${top} L${cx + halfTop} ${top} L${cx + halfBottom} ${bottom} L${cx - halfBottom} ${bottom} Z`;
const glassOuter = `M${cx - halfTop - 3} ${top - 4} L${cx + halfTop + 3} ${top - 4} L${cx + halfBottom + 2} ${bottom + 7} Q${cx + halfBottom + 1.5} ${bottom + 9} ${cx + halfBottom - 1} ${bottom + 9} L${cx - halfBottom + 1} ${bottom + 9} Q${cx - halfBottom - 1.5} ${bottom + 9} ${cx - halfBottom - 2} ${bottom + 7} Z`;

/** Grains du bac : rangées décalées, orientations variées mais fixes (pas de hasard au rendu). */
const beans = Array.from({ length: 32 }, (_, i) => {
  const row = Math.floor(i / 8);
  const x = cx - 45 + (i % 8) * 12.5 + (row % 2) * 5;
  return `<use href="#bean" transform="translate(${x} ${-9 + row * 8 + ((i * 5) % 4)}) rotate(${(i * 67) % 180})"/>`;
}).join("");

export const machineSvg = /* svg */ `
<svg class="machine" part="machine" viewBox="0 -36 300 416" aria-hidden="true" focusable="false">
  <defs>
    <symbol id="logo" viewBox="${LOGO_VIEWBOX}">${LOGO_PATHS.map((d) => `<path d="${d}"/>`).join("")}</symbol>
    <clipPath id="glass-clip"><path class="glass-clip-path" d="${glassInner}"/></clipPath>
    <clipPath id="mouth-clip"><path d="M${cx - halfTop} 0 L${cx + halfTop} 0 L${cx + halfTop} ${top} L${cx + halfBottom} ${bottom} L${cx - halfBottom} ${bottom} L${cx - halfTop} ${top} Z"/></clipPath>
    <clipPath id="tray-clip"><rect x="${TRAY.left}" y="320" width="${TRAY.right - TRAY.left}" height="26" rx="5"/></clipPath>
    <symbol id="sugar" viewBox="-6 -6.5 12 13" overflow="visible">
      <path d="M0 -5.5 L5.5 -2.8 L0 0 L-5.5 -2.8 Z" fill="#fff"/>
      <path d="M-5.5 -2.8 L0 0 L0 6 L-5.5 3.2 Z" fill="#ece5d8"/>
      <path d="M5.5 -2.8 L0 0 L0 6 L5.5 3.2 Z" fill="#d3cabb"/>
      <path d="M0 -5.5 L5.5 -2.8 L5.5 3.2 L0 6 L-5.5 3.2 L-5.5 -2.8 Z M0 0 L0 6 M-5.5 -2.8 L0 0 L5.5 -2.8" fill="none" stroke="#b9ae9c" stroke-width="0.5" stroke-linejoin="round"/>
      <circle cx="-2.6" cy="1.6" r="0.45" fill="#cfc5b4"/><circle cx="2.4" cy="2.4" r="0.45" fill="#bfb4a2"/><circle cx="0.6" cy="-3" r="0.4" fill="#e3dccf"/>
    </symbol>
    <clipPath id="hopper-clip"><path d="${hopper}"/></clipPath>
    <symbol id="bean" viewBox="-8 -6 16 12" width="16" height="12" x="-8" y="-6"><ellipse rx="7" ry="4.8"/><path d="M-6.5 .6Q-2 -2.4 0 0T6.5 -.6"/></symbol>
    <clipPath id="liquid-clip"><rect class="liquid-clip-rect" x="100" y="${bottom}" width="82" height="0"/></clipPath>
    <linearGradient id="g-front" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="var(--litha-metal-dark)"/>
      <stop offset="0.12" stop-color="var(--litha-metal)"/>
      <stop offset="0.45" stop-color="var(--litha-metal-light)"/>
      <stop offset="0.8" stop-color="var(--litha-metal)"/>
      <stop offset="1" stop-color="var(--litha-metal-dark)"/>
    </linearGradient>
    <linearGradient id="g-side" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="var(--litha-metal-dark)"/>
      <stop offset="1" stop-color="var(--litha-metal-shadow)"/>
    </linearGradient>
    <radialGradient id="g-bezel" cx="0.4" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#f4f5f7"/>
      <stop offset="0.6" stop-color="#b9bdc3"/>
      <stop offset="1" stop-color="#7d828a"/>
    </radialGradient>
    <linearGradient id="g-chrome" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7b8088"/>
      <stop offset="0.5" stop-color="#f1f2f4"/>
      <stop offset="1" stop-color="#7b8088"/>
    </linearGradient>
    <radialGradient id="g-choco" cx="0.35" cy="0.3" r="0.7">
      <stop offset="0" stop-color="#9a5a35"/>
      <stop offset="1" stop-color="#3d1e10"/>
    </radialGradient>
  </defs>

  <ellipse class="shadow" cx="150" cy="364" rx="122" ry="8"/>

  <!-- bac à grains transparent -->
  <g clip-path="url(#hopper-clip)"><path class="hopper-back" d="${hopper}"/><g class="beans">${beans}</g></g>
  <path class="hopper" d="${hopper}"/>
  <path class="hopper-shine" d="M${cx - 45} -14 L${cx - 40} 12"/>
  <rect class="hopper-lid" x="${cx - 56}" y="-28" width="112" height="8" rx="4"/>

  <!-- corps : face latérale + face avant brossée -->
  <path d="M226 22 Q250 24 254 46 L254 322 Q250 344 226 347 Z" fill="url(#g-side)"/>
  <rect x="44" y="18" width="194" height="330" rx="26" fill="url(#g-front)"/>
  <rect x="52" y="22" width="178" height="4" rx="2" class="shine"/>
  <line x1="50" y1="262" x2="232" y2="262" class="seam"/>

  <!-- écran rond -->
  <circle cx="${SCREEN.cx}" cy="${SCREEN.cy}" r="75" fill="url(#g-bezel)"/>
  <circle cx="${SCREEN.cx}" cy="${SCREEN.cy}" r="64" class="screen"/>
  <circle cx="${SCREEN.cx}" cy="${SCREEN.cy}" r="${SCREEN.ring}" class="ring-track"/>
  <circle cx="${SCREEN.cx}" cy="${SCREEN.cy}" r="${SCREEN.ring}" class="ring"
          stroke-dasharray="${RING_LENGTH.toFixed(2)}" stroke-dashoffset="${RING_LENGTH.toFixed(2)}"
          transform="rotate(-90 ${SCREEN.cx} ${SCREEN.cy})"/>
  <g class="screen-ui">
    <g class="screen-cup" transform="translate(${SCREEN.cx - 11} ${SCREEN.cy - 40})">
      <path d="M2 4 h16 l-1.5 12 q-0.5 3 -3.5 3 h-6 q-3 0 -3.5 -3 Z" class="cup-outline"/>
      <path d="M18 7 q5 0 5 4 q0 4 -6 4" class="cup-outline"/>
      <rect class="cup-fill" x="3" y="6" width="14" height="10"/>
    </g>
    <text class="screen-name" x="${SCREEN.cx}" y="${SCREEN.cy + 2}" text-anchor="middle"></text>
    <text class="screen-value" x="${SCREEN.cx}" y="${SCREEN.cy + 26}" text-anchor="middle"></text>
    <g class="screen-sugar">${[-12, 0, 12].map((dx) => `<use href="#sugar" x="${SCREEN.cx + dx - 5}" y="${SCREEN.cy + 33}" width="10" height="11"/>`).join("")}</g>
  </g>
  <path class="screen-glare" d="M${SCREEN.cx - 50} ${SCREEN.cy - 22} A 58 58 0 0 1 ${SCREEN.cx + 18} ${SCREEN.cy - 60}"/>

  <!-- vapeur (derrière le bec : elle passe autour) -->
  <g class="steam">
    <path d="M${cx - 13} 254 q-4 -7 -10 -12 q-6 -6 -4 -16"/>
    <path d="M${cx} 252 q-5 -8 0 -16 q5 -8 0 -16"/>
    <path d="M${cx + 13} 254 q4 -7 10 -12 q6 -6 4 -16"/>
  </g>

  <!-- groupe d'extraction et bec chromé -->
  <rect x="118" y="186" width="46" height="44" rx="6" class="head"/>
  <rect x="124" y="192" width="34" height="3" rx="1.5" class="head-shine"/>
  <ellipse cx="${cx}" cy="240" rx="20" ry="6" class="spout-ring"/>
  <rect x="${cx - 9}" y="236" width="5" height="12" rx="2" fill="url(#g-chrome)"/>
  <rect x="${cx + 4}" y="236" width="5" height="12" rx="2" fill="url(#g-chrome)"/>

  <!-- filets -->
  <g class="streams">
    <line class="stream" x1="${cx - 6.5}" y1="248" x2="${cx - 6.5}" y2="${bottom}"/>
    <line class="stream" x1="${cx + 6.5}" y1="248" x2="${cx + 6.5}" y2="${bottom}"/>
  </g>

  <!-- égouttoir -->
  <rect x="${TRAY.left}" y="${TRAY.top}" width="${TRAY.right - TRAY.left}" height="13" rx="5" fill="url(#g-chrome)"/>
  <g class="grill">
    ${Array.from({ length: 17 }, (_, i) => `<line x1="${40 + i * 12.6}" y1="334" x2="${40 + i * 12.6}" y2="341"/>`).join("")}
  </g>
  <g clip-path="url(#tray-clip)"><ellipse class="puddle" cx="60" cy="333" rx="0" ry="3.8"/></g>
  <g class="drips"></g>

  <!-- chocolats -->
  <g class="chocolates">
    <circle cx="190" cy="323" r="7.5" fill="url(#g-choco)"/>
    <circle cx="205" cy="324" r="7" fill="url(#g-choco)"/>
  </g>

  <!-- verre : le liquide est dessiné en coordonnées « monde » (surface horizontale) et découpé par
       le contour du verre, qui pivote avec lui quand il se renverse -->
  <g class="cup">
    <g class="sugar-layer" clip-path="url(#mouth-clip)"></g>
    <g clip-path="url(#glass-clip)">
      <g class="liquid"></g>
      <g class="bubbles" clip-path="url(#liquid-clip)">
        <circle cx="${cx - 12}" cy="${bottom - 2}" r="1.4"/><circle cx="${cx - 3}" cy="${bottom - 2}" r="1"/>
        <circle cx="${cx + 7}" cy="${bottom - 2}" r="1.6"/><circle cx="${cx + 14}" cy="${bottom - 2}" r="1.1"/>
      </g>
      <g class="art"></g>
      <g class="fx"></g>
    </g>
    <g class="glass-group">
      <path class="glass" d="${glassOuter}"/>
      <path class="glass-inner" d="${glassInner}"/>
      <path class="glass-shine" d="M${cx - halfTop + 4} ${top + 4} L${cx - halfBottom + 3} ${bottom - 2}"/>
      <use href="#logo" class="glass-logo" x="${cx - 15}" y="${top + 16}" width="30" height="38"/>
    </g>
    <path class="spill-stream" d=""/>
    <g class="sugar-front"></g>
  </g>

  <!-- décor de Noël (thème « noel ») -->
  <g class="deco-noel" transform="translate(200 20) rotate(14)">
    <path class="hat" d="M-33 -3 C-29 -36 -6 -57 20 -56 C40 -55 54 -41 60 -20 C55 -24 49 -24 45 -20 C41 -33 32 -40 22 -38 C31 -27 33 -14 33 -3 Z"/>
    <path class="hat-shade" d="M8 -50 C24 -48 31 -27 33 -3 L22 -3 C22 -22 18 -38 8 -50 Z"/>
    <rect class="hat-fur" x="-40" y="-9" width="80" height="15" rx="7.5"/>
    <circle class="hat-fur" cx="58" cy="-16" r="7.5"/>
  </g>

</svg>`;
