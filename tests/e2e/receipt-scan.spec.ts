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

test("escanea unidades, seriales y un producto nuevo, y registra el ingreso", async ({
  page,
}) => {
  const plain = `E2E-P-${STAMP}`;
  const serialized = `E2E-S-${STAMP}`;
  const scan = async (text: string) => {
    const input = page.getByLabel("Escanear serial o código");
    await input.fill(text);
    await input.press("Enter");
  };
  await page.goto("/inventario/ingresos/nuevo?almacen=LP");
  await page.waitForLoadState("networkidle");
  const dialog = page.getByRole("dialog", { name: "Producto nuevo" });

  await scan(plain);
  await expect(dialog.getByLabel(/^Código/)).toHaveValue(plain);
  await dialog.getByLabel("Descripción").fill("Cable escaneado");
  await dialog.getByLabel(/^Costo unit/).fill("2");
  await dialog.getByRole("button", { name: "Guardar línea" }).click();
  await expect(dialog).toBeHidden();
  await scan(plain);
  await scan(plain);
  await expect(page.getByText(`${plain} · 3 en el ingreso`)).toBeVisible();

  await scan(serialized);
  await dialog.getByLabel(/^Seriales/).fill(`${STAMP}-1`);
  await dialog.getByLabel(/^Costo unit/).fill("0");
  await dialog.getByRole("button", { name: "Guardar línea" }).click();
  await expect(page.getByText(/Leyendo seriales de/)).toBeVisible();
  await scan(`${STAMP}-2`);
  await scan(`${STAMP}-2`);
  await expect(page.getByText(/ya está en el ingreso/)).toBeVisible();
  await page.getByLabel(`Costo unitario USD de ${serialized}`).fill("10");
  await expect(
    page.getByText("2 líneas · 5 unidades · USD 26.00"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Registrar ingreso" }).click();
  await expect(page.getByText(/Ingreso N\.º \d+ registrado/)).toBeVisible();
});
