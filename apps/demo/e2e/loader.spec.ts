import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** Loaders créés par brew() (on exclut ceux que React garde dans la page). */
const brewed = (page: Page) => page.locator("litha-pause-cafe:not(.controlled, .vitrine)");

/** L'anecdote est affichée, fondu d'apparition terminé (il fausse la mesure des contrastes). */
async function tipShown(page: Page) {
  const title = page.getByRole("dialog").getByText("Le saviez-vous\u202f?");
  await expect(title).toBeVisible({ timeout: 12000 });
  await tipSettled(page);
}

/** Un message est affiché, blague ou anecdote, fondu terminé. */
async function tipSettled(page: Page) {
  const tip = page.getByRole("dialog").locator(".tip");
  await expect(tip).toBeVisible();
  await expect(tip).toHaveCSS("opacity", "1");
}

test("la page de démo n'a pas de problème d'accessibilité", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("progression réelle : le verre se remplit puis on déguste", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Progression réelle (5 requêtes)" }).click();
  const loader = brewed(page);
  await expect(loader).toHaveAttribute("state", "brewing");
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.screenshot({ path: "test-results/brewing.png" });

  // la modale ouverte doit aussi être accessible
  await tipSettled(page);
  const axe = await new AxeBuilder({ page })
    .include("litha-pause-cafe:not(.controlled, .vitrine)")
    .analyze();
  expect(axe.violations).toEqual([]);

  await expect(loader).toHaveAttribute("state", "ready", { timeout: 8000 });
  const sip = page.getByRole("button", { name: "Déguster ☕" });
  await expect(sip).toBeFocused();
  await page.screenshot({ path: "test-results/ready.png" });
  await sip.click();
  await expect(brewed(page)).toHaveCount(0);
  await expect(page.getByText("5 requêtes terminées")).toBeVisible();
});

test("Échap est ignoré pendant la préparation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Chargement de durée inconnue" }).click();
  await page.keyboard.press("Escape");
  await expect(brewed(page)).toHaveAttribute("state", "brewing");
});

test("une erreur renverse le verre ; « Réessayer » relance, « Fermer » relance l'erreur", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Renverser le café" }).click();
  const retry = page.getByRole("button", { name: "Réessayer" });
  await expect(retry).toBeVisible({ timeout: 10000 });
  await expect(retry).toBeFocused();
  await retry.click();
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 10000 });
  await page.getByRole("button", { name: "Déguster ☕" }).click();
  await expect(page.getByText("Réussi après 2 tentatives.")).toBeVisible();

  await page.getByRole("button", { name: "Renverser le café" }).click();
  await page.getByRole("button", { name: "Fermer" }).click({ timeout: 10000 });
  await expect(page.getByText("Erreur interceptée : Plus de grains !")).toBeVisible();
  await expect(brewed(page)).toHaveCount(0);
});

test("une très longue attente affiche des anecdotes puis permet d'annuler", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Très longue attente" }).click();
  // durée inconnue : pas de pourcentage, ni à l'écran ni pour les lecteurs d'écran
  await expect(page.getByRole("dialog").getByText("En cours…")).toBeVisible();
  await expect(page.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
  const cancel = page.getByRole("button", { name: "Annuler le chargement" });
  await expect(cancel).toBeHidden();
  await expect(cancel).toBeVisible({ timeout: 10000 });
  await tipShown(page);
  const axe = await new AxeBuilder({ page })
    .include("litha-pause-cafe:not(.controlled, .vitrine)")
    .analyze();
  expect(axe.violations).toEqual([]);
  await cancel.click();
  await expect(page.getByText(/Chargement annulé/)).toBeVisible();
  await expect(brewed(page)).toHaveCount(0);
});

test("un clic à l'extérieur ferme une fois prêt, pas avant", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Progression réelle (5 requêtes)" }).click();
  await page.mouse.click(5, 5);
  await expect(brewed(page)).toHaveAttribute("state", "brewing");
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 8000 });
  await page.mouse.click(5, 5);
  await expect(brewed(page)).toHaveCount(0);
});

test.describe("animations réduites", () => {
  test.use({ reducedMotion: "reduce" });

  test("le verre se remplit et l'erreur s'affiche, sans animation", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Progression réelle (5 requêtes)" }).click();
    await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 8000 });
    await page.screenshot({ path: "test-results/reduit-pret.png" });
    await page.getByRole("button", { name: "Déguster ☕" }).click();
    await expect(brewed(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Renverser le café" }).click();
    const retry = page.getByRole("button", { name: "Réessayer" });
    await expect(retry).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: "test-results/reduit-erreur.png" });
    await retry.click();
    await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 10000 });
  });
});

test("le thème Noël est accessible", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Noël" }).check();
  await page.getByRole("button", { name: "Très longue attente" }).click();
  await expect(page.getByRole("button", { name: "Annuler le chargement" })).toBeVisible({
    timeout: 10000,
  });
  await tipShown(page);
  const axe = await new AxeBuilder({ page })
    .include("litha-pause-cafe:not(.controlled, .vitrine)")
    .analyze();
  expect(axe.violations).toEqual([]);
});

test("si le navigateur ferme la fenêtre pendant la préparation, elle revient", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Progression réelle (5 requêtes)" }).click();
  await expect(brewed(page)).toHaveAttribute("state", "brewing");
  await brewed(page).evaluate((el) => el.shadowRoot?.querySelector("dialog")?.close());
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 8000 });
});

test("un loader déplacé dans la page continue de se remplir", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Chargement de durée inconnue" }).click();
  await expect(brewed(page)).toHaveAttribute("state", "brewing");
  const before = await brewed(page).evaluate((el) => {
    document.querySelector("main")?.append(el); // déplacement : déconnexion puis reconnexion
    return (el as HTMLElement & { level: number }).level;
  });
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect
    .poll(() => brewed(page).evaluate((el) => (el as HTMLElement & { level: number }).level))
    .toBeGreaterThan(before + 5);
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 10000 });
});

test("un loader prêt puis déplacé reste ouvert, et se ferme seul ensuite", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Fermeture automatique" }).click();
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 10000 });
  const after = await brewed(page).evaluate(async (el) => {
    document.querySelector("main")?.append(el);
    await new Promise((resolve) => setTimeout(resolve, 500));
    return el.getAttribute("state");
  });
  expect(after).toBe("ready");
  await expect(brewed(page)).toHaveCount(0);
});

test("le son est coupé par défaut, et se coupe dans la fenêtre quand il est activé", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    Object.assign(window, { contexts });
    const Original = window.AudioContext;
    if (!Original) return;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        contexts.push(this);
      }
    };
  });
  const states = () =>
    page.evaluate(() =>
      (window as unknown as { contexts: AudioContext[] }).contexts.map((c) => c.state),
    );
  await page.goto("/");
  const supported = await page.evaluate(() => "AudioContext" in window);
  test.skip(!supported, "navigateur de test sans Web Audio");
  const start = page.getByRole("button", { name: "Très longue attente" });
  await start.click();
  await expect(page.getByRole("button", { name: "Couper le son" })).toBeHidden();
  expect(await states()).toEqual([]);
  await page.reload();
  await page.getByLabel("Ambiance sonore").check();
  await start.click();
  expect(await states()).toHaveLength(1);
  await page.getByRole("button", { name: "Couper le son" }).click();
  await expect(page.getByRole("button", { name: "Activer le son" })).toBeVisible();
  await expect.poll(states).toEqual(["closed"]);
});

test("sur un téléphone couché, le bouton final reste visible", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await page.getByRole("button", { name: "Servez-moi un café" }).click();
  await expect(page.getByRole("button", { name: "Déguster ☕" })).toBeInViewport({
    ratio: 1,
    timeout: 12000,
  });
});

for (const name of ["react", "vue", "angular"]) {
  test(`l'exemple ${name} suit la progression, se ferme et se relance`, async ({ page }) => {
    await page.goto(`/exemples/${name}.html`);
    const start = page.getByRole("button", { name: "Importer les fichiers" });
    const loader = page.locator("litha-pause-cafe");
    for (let run = 0; run < 2; run++) {
      await start.click();
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", /^[1-9]\d$/);
      await page.getByRole("button", { name: "Déguster ☕" }).click({ timeout: 10000 });
      await expect(loader).toHaveAttribute("state", "closed");
    }
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
  });
}

test.describe("la machine dans la page", () => {
  const level = (page: Page) =>
    page.locator(".vitrine").evaluate((el) => (el as HTMLElement & { level: number }).level);

  test("prépare la boisson choisie, et se fige derrière une fenêtre ou hors écran", async ({
    page,
  }) => {
    await page.goto("/");
    const machine = page.locator(".vitrine");
    await expect.poll(() => level(page)).toBeGreaterThan(4);
    expect(await page.evaluate(() => document.querySelector(":modal"))).toBeNull();
    await page.getByLabel("Boisson").selectOption("ristretto");
    await page.getByRole("radio", { name: "Noël" }).check();
    await expect(machine.locator(".screen-name")).toHaveText("Ristretto");
    await expect(machine).toHaveAttribute("theme", "noel");

    await page.getByRole("button", { name: "Servez-moi un café" }).click();
    await expect(machine).toHaveClass(/paused/);
    const frozen = await level(page);
    await page.waitForTimeout(800);
    expect(await level(page)).toBe(frozen);
    await page.getByRole("button", { name: "Déguster ☕" }).click({ timeout: 12000 });
    await expect(machine).not.toHaveClass(/paused/);

    await page.getByRole("heading", { name: "Angular" }).evaluate((el) => {
      document.querySelector(".top")?.setAttribute("style", "margin-bottom: 2000px");
      el.scrollIntoView();
    });
    await expect(machine).toHaveClass(/paused/);
  });

  test("repart pour une nouvelle boisson après l'avoir servie", async ({ page }) => {
    test.setTimeout(60000);
    await page.goto("/");
    const machine = page.locator(".vitrine");
    await expect(machine).toHaveAttribute("state", "ready", { timeout: 30000 });
    await expect(machine).toHaveAttribute("state", "brewing", { timeout: 15000 });
    expect(await level(page)).toBeLessThan(20);
  });

  test("reste immobile, boisson prête, avec les animations réduites", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".vitrine")).toHaveAttribute("state", "ready");
    await page.waitForTimeout(6000);
    await expect(page.locator(".vitrine")).toHaveAttribute("state", "ready");
  });
});
