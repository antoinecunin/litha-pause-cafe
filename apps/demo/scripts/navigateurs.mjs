// Mêmes instants capturés sur Chromium, Firefox et WebKit pour comparer le rendu.
// Usage : node scripts/navigateurs.mjs [url] [dossier]
import { chromium, firefox, webkit } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:5173";
const out = process.argv[3] ?? "captures/navigateurs";

const scenarios = [
  // [nom, boisson, sucres, bouton, thème, [[instant ms, étiquette] | [instant, "CLICK"]]]
  [
    "cappuccino",
    "cappuccino",
    2,
    "Progression réelle (5 requêtes)",
    "Litha",
    [
      [1800, "remplissage"],
      [4900, "pret"],
    ],
  ],
  ["latte", "latte-macchiato", 0, "Progression réelle (5 requêtes)", "Litha", [[5200, "pret"]]],
  ["sucre", "espresso", 3, "Chargement de durée inconnue", "Litha", [[1800, "plouf"]]],
  [
    "erreur",
    "cappuccino",
    0,
    "Simuler une erreur",
    "Litha",
    [
      [3350, "renverse"],
      [5200, "flaque"],
    ],
  ],
  ["noel", "chocolat", 2, "Progression réelle (5 requêtes)", "Noël", [[5200, "pret"]]],
  ["longue", "lungo", 0, "Très longue attente", "Litha", [[9000, "anecdote"]]],
];

for (const [label, type] of [
  ["chromium", chromium],
  ["firefox", firefox],
  ["webkit", webkit],
]) {
  const browser = await type.launch();
  const page = await browser.newPage({
    viewport: { width: 900, height: 900 },
    deviceScaleFactor: 2,
  });
  for (const [name, drink, sugar, button, theme, times] of scenarios) {
    await page.goto(url);
    await page.getByRole("radio", { name: theme }).check();
    await page.getByLabel("Boisson").selectOption(drink);
    await page.getByLabel(/Sucres/).fill(String(sugar));
    await page.getByRole("button", { name: button }).click();
    const start = Date.now();
    for (const [at, step] of times) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
      const box = await page.getByRole("dialog").last().boundingBox();
      await page.screenshot({
        path: `${out}/${name}-${step}-${label}.png`,
        clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 },
      });
    }
  }
  await browser.close();
}
