import { type BrewOptions, brew } from "litha-pause-cafe";
import { LithaCoffeeLoader } from "litha-pause-cafe/react";
import { useState } from "react";
import { Vitrine } from "./Vitrine";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const THEMES = {
  Litha: {},
  Noël: {},
  Nuit: {
    "--litha-surface": "#141a16",
    "--litha-text": "#eef3ee",
    "--litha-accent": "#2fbf71",
    "--litha-backdrop": "rgb(0 6 2 / 0.75)",
  },
  Graphite: {
    "--litha-metal": "#3c3f45",
    "--litha-metal-light": "#5b5f66",
  },
  "À vos couleurs": {},
} satisfies Record<string, Record<string, string>>;

const DRINKS = [
  ["random", "Surprise"],
  ["ristretto", "Ristretto"],
  ["espresso", "Espresso"],
  ["lungo", "Lungo"],
  ["cappuccino", "Cappuccino"],
  ["latte-macchiato", "Latte macchiato"],
  ["chocolat", "Chocolat chaud"],
] as const;
type ThemeName = keyof typeof THEMES;

const COLORS = [
  ["--litha-accent", "Boutons"],
  ["--litha-surface", "Fenêtre"],
  ["--litha-metal", "Machine"],
  ["--litha-screen-ui", "Écran"],
] as const;

/** Noir ou blanc, selon ce qui se lit le mieux sur `color` (luminance WCAG). */
function readableOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#1d2a22" : "#ffffff";
}

export function App() {
  const [theme, setTheme] = useState<ThemeName>("Litha");
  const [drink, setDrink] = useState<string>("cappuccino");
  const [sugar, setSugar] = useState(1);
  const [sound, setSound] = useState(false);
  const [colors, setColors] = useState<Record<(typeof COLORS)[number][0], string>>({
    "--litha-accent": "#1f4e8c",
    "--litha-surface": "#eef4fb",
    "--litha-metal": "#d9613c",
    "--litha-screen-ui": "#ffd166",
  });
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const [log, setLog] = useState("Prêt à servir.");
  const [controlled, setControlled] = useState({ open: false, progress: 0, done: false });

  const custom = theme === "À vos couleurs";
  const customStyle = {
    ...colors,
    "--litha-accent-contrast": readableOn(colors["--litha-accent"]),
    "--litha-text": readableOn(colors["--litha-surface"]),
  };
  const style = custom ? customStyle : THEMES[theme];
  const themeAttr = theme === "Noël" ? ("noel" as const) : undefined;
  const opts = { style, drink, sugar, lang, sound, ...(themeAttr && { theme: themeAttr }) };

  const customTexts = async () => {
    setLog("Textes personnalisés : étapes, bouton et anecdotes propres à l'application…");
    await brew(wait(7000), {
      ...opts,
      texts: {
        // une liste à vous, répartie sur la progression
        steps: [
          "Connexion à votre compte…",
          "Récupération de vos commandes…",
          "Préparation de votre tableau de bord…",
        ],
        ready: "Votre espace client est prêt !",
        action: "Entrer",
        tipTitle: "Astuce :",
        tips: ["Vos factures sont disponibles dans l'onglet « Documents »."],
      },
    });
    setLog("Textes personnalisés : terminé.");
  };

  const simulated = async () => {
    setLog("Chargement d'une durée inconnue…");
    await brew(wait(6000), opts);
    setLog("Chargement terminé (durée inconnue).");
  };

  const veryLong = async () => {
    setLog("Très longue attente : anecdotes, puis « Annuler » au bout de 8 s…");
    try {
      // la fonction reçoit un signal d'annulation : on arrête le travail si l'utilisateur annule
      await brew(
        (signal) =>
          new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 30_000);
            signal.addEventListener("abort", () => {
              clearTimeout(timer);
              reject(signal.reason);
            });
          }),
        opts,
      );
      setLog("Très longue attente terminée.");
    } catch (e) {
      setLog(`Chargement annulé par l'utilisateur (${(e as Error).name}).`);
    }
  };

  const realProgress = async () => {
    setLog("5 requêtes en parallèle…");
    const tasks = [900, 1600, 2300, 3000, 3800].map((ms, i) => wait(ms).then(() => i));
    await brew(tasks, opts);
    setLog("5 requêtes terminées (progression réelle).");
  };

  const upload = async (options: BrewOptions = opts) => {
    setLog("Envoi d'un fichier, de 0 à 100 %…");
    // la fonction donne sa progression réelle avec report()
    await brew(async (_signal, report) => {
      for (let p = 0; p <= 100; p += 2) {
        report(p);
        await wait(100);
      }
    }, options);
    setLog("Fichier envoyé (progression réelle).");
  };

  const christmas = () => {
    setTheme("Noël");
    return upload({ ...opts, style: {}, theme: "noel" });
  };

  const autoClose = async () => {
    await brew(wait(3000), { ...opts, autoClose: 1500, readyLabel: "Servi !" });
    setLog("Fermeture automatique.");
  };

  const failing = async () => {
    let attempts = 0;
    try {
      // 1re tentative : erreur (le verre se renverse) ; « Réessayer » relance la fonction, qui réussit
      await brew(async () => {
        attempts += 1;
        await wait(2800);
        if (attempts === 1) throw new Error("Plus de grains !");
      }, opts);
      setLog(`Réussi après ${attempts} tentatives.`);
    } catch (e) {
      setLog(`Erreur interceptée : ${(e as Error).message}`);
    }
  };

  const controlledRun = async () => {
    setControlled({ open: true, progress: 0, done: false });
    for (let p = 10; p <= 100; p += 10) {
      await wait(350);
      setControlled((c) => ({ ...c, progress: p, done: p === 100 }));
    }
  };

  return (
    <main>
      <div className="top">
        <header className="hero">
          <p className="eyebrow">Nuit de l'Info 2026 · Défi Litha Espresso</p>
          <h1>
            Faites couler le café,
            <br />
            pas les performances.
          </h1>
          <p className="lead">
            <code>litha-pause-cafe</code> transforme vos temps de chargement en pause-café : une
            machine Litha remplit votre verre au rythme de vos requêtes. Un Web Component léger,
            utilisable avec React, Vue, Svelte, Angular ou du HTML simple.
          </p>
          <div className="cta">
            <button type="button" onClick={() => upload()}>
              Servez-moi un café
            </button>
            <button type="button" className="ghost" onClick={failing}>
              Renverser le café
            </button>
            <button type="button" className="ghost" onClick={christmas}>
              Le servir à Noël
            </button>
          </div>
          <code className="install">npm install litha-pause-cafe</code>
        </header>
        <Vitrine
          drink={drink}
          sugar={sugar}
          lang={lang}
          style={style}
          {...(themeAttr && { theme: themeAttr })}
        />

        <section className="try" aria-labelledby="essayer">
          <h2 id="essayer">Essayer</h2>
          <fieldset className="themes">
            <legend>Thème</legend>
            {(Object.keys(THEMES) as ThemeName[]).map((name) => (
              <label key={name}>
                <input
                  type="radio"
                  name="theme"
                  checked={theme === name}
                  onChange={() => setTheme(name)}
                />
                {name}
              </label>
            ))}
          </fieldset>
          {custom && (
            <div className="colors">
              {COLORS.map(([name, label]) => (
                <label key={name}>
                  <input
                    type="color"
                    value={colors[name]}
                    onChange={(e) => setColors({ ...colors, [name]: e.target.value })}
                  />
                  {label}
                </label>
              ))}
              <pre>
                <code>{`litha-coffee-loader {\n${Object.entries(customStyle)
                  .map(([name, value]) => `  ${name}: ${value};`)
                  .join("\n")}\n}`}</code>
              </pre>
            </div>
          )}
          <div className="settings">
            <label>
              Boisson
              <select value={drink} onChange={(e) => setDrink(e.target.value)}>
                {DRINKS.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Langue du loader
              <select value={lang} onChange={(e) => setLang(e.target.value as "fr" | "en")}>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              Sucres : {sugar}
              <input
                type="range"
                min={0}
                max={3}
                value={sugar}
                onChange={(e) => setSugar(Number(e.target.value))}
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
              Ambiance sonore
            </label>
          </div>
          <button type="button" className="launch" onClick={() => upload()}>
            Lancer avec ces réglages
          </button>
          <div className="cases">
            <div>
              <h3>Progression connue</h3>
              <button type="button" className="ghost" onClick={realProgress}>
                Progression réelle (5 requêtes)
              </button>
              <button type="button" className="ghost" onClick={controlledRun}>
                Composant React contrôlé
              </button>
            </div>
            <div>
              <h3>Durée inconnue</h3>
              <button type="button" className="ghost" onClick={simulated}>
                Chargement de durée inconnue
              </button>
              <button type="button" className="ghost" onClick={veryLong}>
                Très longue attente (annulable)
              </button>
            </div>
            <div>
              <h3>Sur mesure</h3>
              <button type="button" className="ghost" onClick={customTexts}>
                Textes personnalisés
              </button>
              <button type="button" className="ghost" onClick={autoClose}>
                Fermeture automatique
              </button>
            </div>
          </div>
          <output aria-live="polite" className="log">
            {log}
          </output>
        </section>
      </div>

      <section aria-labelledby="usage">
        <h2 id="usage">Utilisation</h2>
        <div className="code-grid">
          <article>
            <h3>JavaScript</h3>
            <pre>
              <code>{`import { brew } from "litha-pause-cafe";

const data = await brew(
  fetch("/api/menu").then((r) => r.json())
);`}</code>
            </pre>
          </article>
          <article>
            <h3>HTML</h3>
            <pre>
              <code>{`<script type="module" src="https://esm.sh/litha-pause-cafe"></script>

<litha-coffee-loader open progress="40">
</litha-coffee-loader>`}</code>
            </pre>
          </article>
          <article>
            <h3>À la main</h3>
            <pre>
              <code>{`const loader = document.querySelector("litha-coffee-loader");

loader.show(); // démarre
loader.progress = 60; // facultatif : progression réelle
loader.complete(); // le café est prêt
loader.close(); // arrête tout de suite`}</code>
            </pre>
          </article>
          <article>
            <h3>React</h3>
            <pre>
              <code>{`import { LithaCoffeeLoader } from "litha-pause-cafe/react";

<LithaCoffeeLoader
  open={loading}
  progress={percent}
  onClose={() => setLoading(false)} />`}</code>
            </pre>
            <a href="./exemples/react.html">Exemple React complet</a>
          </article>
          <article>
            <h3>Vue</h3>
            <pre>
              <code>{`import "litha-pause-cafe";

<litha-coffee-loader
  :open="loading"
  :progress="percent"
  @litha-close="loading = false" />`}</code>
            </pre>
            <a href="./exemples/vue.html">Exemple Vue complet</a>
          </article>
          <article>
            <h3>Angular</h3>
            <pre>
              <code>{`// schemas: [CUSTOM_ELEMENTS_SCHEMA]
import "litha-pause-cafe";

<litha-coffee-loader
  [open]="loading()"
  [progress]="percent()"
  (litha-close)="loading.set(false)" />`}</code>
            </pre>
            <a href="./exemples/angular.html">Exemple Angular complet</a>
          </article>
        </div>
      </section>

      <LithaCoffeeLoader
        open={controlled.open}
        progress={controlled.progress}
        done={controlled.done}
        className="controlled"
        drink={drink}
        sugar={sugar}
        lang={lang}
        sound={sound}
        label={
          lang === "en" ? "React component driven by state" : "Composant React piloté par l'état"
        }
        style={style}
        {...(themeAttr && { theme: themeAttr })}
        onClose={() => {
          setControlled({ open: false, progress: 0, done: false });
          setLog("Composant React fermé.");
        }}
      />
    </main>
  );
}
