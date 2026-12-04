// tests/e2e/assets.spec.ts
// Recorrido del inventario de activos (AGENTS.md §2.12, §12 F9): TI registra dos laptops con sus piezas, entrega
// una a la ingeniera, ella confirma «Lo recibí», TI pasa la RAM de 16 GB de la otra laptop a la suya en la mesa
// de taller y el historial de ambas lo cuenta (caso ACTIVOS-01 a escala).
import { type Browser, expect, type Page, test } from "@playwright/test";
import { type E2E_USERS, storageFor } from "./users";

test.describe.configure({ mode: "serial" });

const STAMP = Date.now();
const laptops = { a: { id: "", tag: "" }, b: { id: "", tag: "" } };

async function as(
  browser: Browser,
  role: keyof typeof E2E_USERS,
): Promise<Page> {
  const context = await browser.newContext({ storageState: storageFor(role) });
  return context.newPage();
}

async function pick(page: Page, id: string, text: string) {
  await page.locator(`#${id}`).fill(text);
  await page
    .getByRole("option", { name: new RegExp(text) })
    .first()
    .click();
}

// POR QUÉ: al elegir «Laptop» el formulario propone una fila por ranura; se deja CPU y RAM y se quitan las demás.
async function registerLaptop(page: Page, model: string, ramGb: number) {
  await page.goto("/activos/nuevo");
  await pick(page, "asset-categoryId", "Laptop");
  await pick(page, "asset-cityId", "La Paz");
  await pick(page, "asset-brandId", "HEWLETT PACKARD inc");
  await page.locator("#asset-model").fill(model);
  const remove = page.getByRole("button", { name: "Quitar pieza" });
  while ((await remove.count()) > 2) await remove.last().click();
  await page
    .getByPlaceholder("Modelo", { exact: true })
    .first()
    .fill("i5-1135G7");
  await page.getByLabel("Capacidad en GB").nth(1).fill(String(ramGb));
  await page.getByLabel("Serial de la pieza").nth(1).fill(`RAM-${model}`);
  await page.getByRole("button", { name: "Registrar activo" }).click();
  await page.waitForURL(/\/activos\?q=/);
  const tag = new URL(page.url()).searchParams.get("q") ?? "";
  await page.getByRole("link", { name: tag }).first().click();
  await page.waitForURL(/\/activos\/[0-9a-f-]{36}$/);
  return { id: page.url().split("/").pop() ?? "", tag };
}

test("TI registra dos laptops con sus piezas y entrega una", async ({
  browser,
}) => {
  const page = await as(browser, "ti");
  laptops.a = await registerLaptop(page, `E2E-A-${STAMP}`, 8);
  laptops.b = await registerLaptop(page, `E2E-B-${STAMP}`, 16);

  await page.goto(`/activos/${laptops.a.id}`);
  await page.getByRole("button", { name: "Entregar" }).click();
  await pick(page, "assign-person", "Elena Ingeniera");
  await page.getByRole("button", { name: "Entregar equipo" }).click();
  await expect(page.getByText("Asignado a Elena Ingeniera")).toBeVisible();
});

test("la ingeniera confirma que recibió su laptop", async ({ browser }) => {
  const page = await as(browser, "ingeniero");
  await page.goto(`/activos/${laptops.a.id}`);
  const banner = page.getByRole("region", { name: "Confirmar recepción" });
  await banner.getByRole("button", { name: "Lo recibí" }).click();
  await expect(banner).toBeHidden();
});

test("TI pasa la RAM de 16 GB a la laptop de la ingeniera y el historial lo cuenta", async ({
  browser,
}) => {
  const page = await as(browser, "ti");
  await page.goto(`/activos/taller?a=${laptops.a.id}&b=${laptops.b.id}`);
  const zoneA = page.getByRole("region").filter({ hasText: laptops.a.tag });
  const zoneB = page.getByRole("region").filter({ hasText: laptops.b.tag });
  await zoneB.getByRole("button", { name: /Memoria RAM 16 GB/ }).click();
  await zoneA
    .getByRole("button", { name: /Mover Memoria RAM 16 GB aquí/ })
    .click();
  await expect(zoneA.getByText("i5-1135G7 · 24 GB")).toBeVisible();
  await page.getByPlaceholder("Más memoria para…").fill("Más memoria E2E");
  await page.getByRole("button", { name: "Guardar cambio de piezas" }).click();
  // POR QUÉ: al guardar, el motivo se vacía; recién entonces la operación está en el libro.
  await expect(page.getByPlaceholder("Más memoria para…")).toHaveValue("");

  await page.goto(`/activos/${laptops.a.id}`);
  await expect(page.getByText(/Se instaló Memoria RAM/)).toBeVisible();
  await page.goto(`/activos/${laptops.b.id}`);
  await expect(page.getByText(/Salió Memoria RAM/)).toBeVisible();
});
