// Captures d'étapes de l'animation pour vérification visuelle.
// Usage : node scripts/capture.mjs [url] [dossier]
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:5174";
const out = process.argv[3] ?? "captures";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
const shot = (name) =>
  page.screenshot({
    path: `${out}/${name}.png`,
    clip: { x: 290, y: 180, width: 320, height: 470 },
  });

async function scenario(prefix, drink, sugar, button, times, theme = "Litha") {
  await page.goto(url);
  await page.getByRole("radio", { name: theme }).check();
  await page.locator("select").selectOption(drink);
  await page.getByLabel(/Sucres/).fill(String(sugar));
  await page.getByRole("button", { name: button }).click();
  const start = Date.now();
  for (const [at, name] of times) {
    if (name === "CLICK") {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
      await page.getByRole("button", { name: /Déguster/ }).click();
      continue;
    }
    await page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
    await shot(`${prefix}-${name}`);
  }
}

const only = process.argv[4];
if (!only || only === "sucre")
  await scenario("sucre", "espresso", 3, "Chargement de durée inconnue", [
    [1350, "1"],
    [1550, "2"],
    [1700, "3"],
    [1800, "4"],
    [1900, "5"],
    [2050, "6"],
  ]);
if (!only || only === "renverse")
  await scenario("renverse", "cappuccino", 0, "Simuler une erreur (on renverse !)", [
    [2600, "0"],
    [3000, "1"],
    [3200, "2"],
    [3350, "3"],
    [3500, "4"],
    [3700, "5"],
    [4100, "6"],
    [4600, "7"],
  ]);
if (!only || only === "sert")
  await scenario("sert", "cappuccino", 1, "Progression réelle (5 requêtes)", [
    [4700, "0"],
    [4800, "CLICK"],
    [5000, "1"],
    [5200, "2"],
    [5400, "3"],
  ]);
if (!only || only === "noel")
  await scenario(
    "noel",
    "chocolat",
    2,
    "Progression réelle (5 requêtes)",
    [
      [2000, "1"],
      [4800, "2"],
    ],
    "Noël",
  );
await browser.close();
