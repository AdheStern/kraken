// tests/e2e/receipt-scan.spec.ts
// Ingreso como en la caja de un supermercado (AGENTS.md §2.8, decisión 2026-12-28).
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("almacen") });

const STAMP = Date.now();

test("guardar una segunda línea no registra el ingreso", async ({ page }) => {
  await page.goto("/inventario/ingresos/nuevo?almacen=LP");
  for (const code of [`E2E-A-${STAMP}`, `E2E-B-${STAMP}`]) {
    await page.getByRole("button", { name: "Producto nuevo" }).click();
    const dialog = page.getByRole("dialog", { name: "Producto nuevo" });
    await dialog.getByLabel(/^Código/).fill(code);
    await dialog.getByLabel("Descripción").fill(`Producto ${code}`);
    await dialog.getByLabel(/^Cantidad/).fill("1");
    await dialog.getByLabel(/^Costo unit/).fill("1");
    await dialog.getByRole("button", { name: "Guardar línea" }).click();
    await expect(dialog).toBeHidden();
  }
  await page.waitForTimeout(3000);
  await expect(page.getByText(/Ingreso N\.º \d+ registrado/)).toHaveCount(0);
});
