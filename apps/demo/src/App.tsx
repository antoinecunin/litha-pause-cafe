import { brew } from "litha-coffee-loader";
import { LithaCoffeeLoader } from "litha-coffee-loader/react";
import { useState } from "react";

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
    "--litha-metal-light": "#5b5f66",
    "--litha-metal": "#3c3f45",
    "--litha-metal-dark": "#24262a",
    "--litha-metal-shadow": "#15161a",
  },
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

export function App() {
  const [theme, setTheme] = useState<ThemeName>("Litha");
  const [drink, setDrink] = useState<string>("cappuccino");
  const [sugar, setSugar] = useState(1);
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const [log, setLog] = useState("Prêt à servir.");
  const [controlled, setControlled] = useState({ open: false, progress: 0, done: false });

  const style = THEMES[theme];
  const themeAttr = theme === "Noël" ? ("noel" as const) : undefined;
  const opts = { style, drink, sugar, lang, ...(themeAttr && { theme: themeAttr }) };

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
    setLog("Chargement terminé (progression simulée).");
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
      <header className="hero">
        <p className="eyebrow">Nuit de l'Info 2026 · Défi Litha Espresso</p>
        <h1>
          Faites couler le café,
          <br />
          pas les performances.
        </h1>
        <p className="lead">
          <code>litha-coffee-loader</code> transforme vos temps de chargement en pause-café : une
          machine Litha remplit votre verre au rythme de vos requêtes. Un Web Component léger,
          utilisable avec React, Vue, Svelte, Angular ou du HTML simple.
        </p>
      </header>

      <section aria-labelledby="essayer">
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
        </div>
        <div className="actions">
          <button type="button" onClick={simulated}>
            Chargement de durée inconnue
          </button>
          <button type="button" onClick={veryLong}>
            Très longue attente (annulable)
          </button>
          <button type="button" onClick={realProgress}>
            Progression réelle (5 requêtes)
          </button>
          <button type="button" onClick={autoClose}>
            Fermeture automatique
          </button>
          <button type="button" onClick={controlledRun}>
            Composant React contrôlé
          </button>
          <button type="button" onClick={customTexts}>
            Textes personnalisés
          </button>
          <button type="button" className="ghost" onClick={failing}>
            Simuler une erreur (on renverse !)
          </button>
        </div>
        <output aria-live="polite" className="log">
          {log}
        </output>
      </section>

      <section aria-labelledby="usage">
        <h2 id="usage">Utilisation</h2>
        <div className="code-grid">
          <article>
            <h3>JavaScript</h3>
            <pre>
              <code>{`import { brew } from "litha-coffee-loader";

const data = await brew(
  fetch("/api/menu").then((r) => r.json())
);`}</code>
            </pre>
          </article>
          <article>
            <h3>HTML</h3>
            <pre>
              <code>{`<script type="module" src="https://esm.sh/litha-coffee-loader"></script>

<litha-coffee-loader open progress="40">
</litha-coffee-loader>`}</code>
            </pre>
          </article>
          <article>
            <h3>React</h3>
            <pre>
              <code>{`import { LithaCoffeeLoader } from "litha-coffee-loader/react";

<LithaCoffeeLoader open={loading} progress={pct}
  done={pct === 100} onClose={() => setLoading(false)} />`}</code>
            </pre>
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
