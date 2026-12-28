// tests/e2e/asset-intake.spec.ts
// Ingreso de activos con el escáner (AGENTS.md §2.12, decisión 2026-12-28): TI llena el modelo una vez, escanea dos
// audífonos y recibe una etiqueta por serial; volver a leer uno ya registrado lo avisa.
import { expect, type Page, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("ti") });

const STAMP = Date.now();

async function start(page: Page) {
  await page.goto("/activos/ingreso");
  await page.locator("#intake-category").fill("Audífonos");
  await page.getByRole("option", { name: "Audífonos" }).click();
}

async function scan(page: Page, text: string) {
  const input = page.getByLabel("Escanear el serial");
  await input.fill(text);
  await input.press("Enter");
}

test("TI ingresa varios audífonos escaneando sus seriales", async ({
  page,
}) => {
  await page.goto("/activos");
  await page.getByRole("link", { name: "Ingreso con escáner" }).click();
  await page.waitForURL(/\/activos\/ingreso$/);
  await start(page);
  await page.locator("#intake-model").fill("Evolve2 E2E");
  await scan(page, `AUD-${STAMP}-1`);
  await scan(page, `AUD-${STAMP}-2`);
  await scan(page, `AUD-${STAMP}-2`);
  await expect(page.getByText(/ya está en el ingreso/)).toBeVisible();
  await page.getByRole("button", { name: "Registrar 2 equipos" }).click();
  await expect(page.getByText("2 activos registrados")).toBeVisible();
  await expect(page.getByRole("link", { name: /^DIMA-\d{5}$/ })).toHaveCount(2);

  await start(page);
  await scan(page, `AUD-${STAMP}-1`);
  await expect(page.getByText(/ya es DIMA-\d{5}/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Registrar 1 equipo" }),
  ).toBeDisabled();
});
