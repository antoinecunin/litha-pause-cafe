import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** Loaders créés par brew() (on exclut le composant React contrôlé, toujours présent). */
const brewed = (page: Page) => page.locator("litha-coffee-loader:not(.controlled)");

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
  const axe = await new AxeBuilder({ page })
    .include("litha-coffee-loader:not(.controlled)")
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
  await page.getByRole("button", { name: "Simuler une erreur" }).click();
  const retry = page.getByRole("button", { name: "Réessayer" });
  await expect(retry).toBeVisible({ timeout: 10000 });
  await expect(retry).toBeFocused();
  await retry.click();
  await expect(brewed(page)).toHaveAttribute("state", "ready", { timeout: 10000 });
  await page.getByRole("button", { name: "Déguster ☕" }).click();
  await expect(page.getByText("Réussi après 2 tentatives.")).toBeVisible();

  await page.getByRole("button", { name: "Simuler une erreur" }).click();
  await page.getByRole("button", { name: "Fermer" }).click({ timeout: 10000 });
  await expect(page.getByText("Erreur interceptée : Plus de grains !")).toBeVisible();
  await expect(brewed(page)).toHaveCount(0);
});

test("une très longue attente affiche des anecdotes puis permet d'annuler", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Très longue attente" }).click();
  await expect(page.getByRole("dialog").getByText("Le saviez-vous\u202f?")).toBeVisible({
    timeout: 6000,
  });
  const cancel = page.getByRole("button", { name: "Annuler le chargement" });
  await expect(cancel).toBeHidden();
  await expect(cancel).toBeVisible({ timeout: 10000 });
  const axe = await new AxeBuilder({ page })
    .include("litha-coffee-loader:not(.controlled)")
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

    await page.getByRole("button", { name: "Simuler une erreur" }).click();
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
  await expect(page.getByRole("dialog").getByText("Le saviez-vous\u202f?")).toBeVisible({
    timeout: 6000,
  });
  await expect(page.getByRole("button", { name: "Annuler le chargement" })).toBeVisible({
    timeout: 10000,
  });
  const axe = await new AxeBuilder({ page })
    .include("litha-coffee-loader:not(.controlled)")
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
