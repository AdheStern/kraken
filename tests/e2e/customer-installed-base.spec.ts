// tests/e2e/customer-installed-base.spec.ts
// Equipos y licencias del cliente (decisión 2026-12-09): quien lista CV ve la base instalada con su vigencia y la
// filtra; el ingeniero, que no lista CV, no ve la pestaña. Usa la venta demo de FORTINET a Banco Andino.
import { expect, type Page, test } from "@playwright/test";
import { storageFor } from "./users";

const CUSTOMER = "Banco Andino S.A. (demo)";
const LINE = "Suscripción FORTINET 12 meses";

async function openCustomer(page: Page) {
  await page.goto("/clientes");
  await page.getByRole("link", { name: CUSTOMER }).first().click();
  await page.waitForURL(/\/clientes\/[0-9a-f-]{36}/);
}

test.describe("gerencia general", () => {
  test.use({ storageState: storageFor("gg") });

  test("ve la base instalada y la filtra por vigencia", async ({ page }) => {
    await openCustomer(page);
    await page.getByRole("tab", { name: /Equipos y licencias/ }).click();
    const row = page.getByRole("row").filter({ hasText: LINE });
    await expect(row).toContainText(/Vence en \d+ d/);
    await expect(row.getByRole("link", { name: /LP-\d\d/ })).toBeVisible();

    // POR QUÉ: los días que faltan dependen de cuándo se cargó la semilla; se prueba solo lo que no cambia.
    await page.getByRole("button", { name: "Vencidos" }).click();
    await expect(row).toHaveCount(0);
    await page.getByRole("button", { name: "90 d" }).click();
    await expect(row).toBeVisible();
  });
});

test.describe("ingeniero", () => {
  test.use({ storageState: storageFor("ingeniero") });

  test("no ve la pestaña de equipos y licencias", async ({ page }) => {
    await openCustomer(page);
    await expect(page.getByRole("tab", { name: /Contactos/ })).toBeVisible();
    await expect(
      page.getByRole("tab", { name: /Equipos y licencias/ }),
    ).toHaveCount(0);
  });
});
