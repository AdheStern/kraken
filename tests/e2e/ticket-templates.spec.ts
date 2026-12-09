// tests/e2e/ticket-templates.spec.ts
// Plantillas de ticket (AGENTS.md §2.6, §11; decisión 2026-12-09): el coordinador entra a Administración solo por
// «Plantillas de ticket», crea una de su área con tres subtareas y la usa al crear un ticket, que nace prellenado y
// con sus subtareas en orden.
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("coordinador") });

const NAME = `Alta de VPN E2E ${Date.now()}`;
const SUBTASKS = ["Relevamiento", "Configuración", "Pruebas con el cliente"];

test("el coordinador crea una plantilla y un ticket con ella", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: /Plantillas de ticket/ }).click();
  await page.getByRole("button", { name: "Nueva plantilla" }).click();
  await page.locator("#template-name").fill(NAME);
  await page.locator("#template-title").fill("Alta de VPN para el cliente");
  await page
    .locator("#template-description")
    .fill("Pedir la IP pública y los usuarios.");
  for (const [index, title] of SUBTASKS.entries()) {
    if (index > 0)
      await page.getByRole("button", { name: "Agregar subtarea" }).click();
    await page.getByLabel(`Subtarea ${index + 1}`, { exact: true }).fill(title);
  }
  await page.getByRole("button", { name: "Guardar plantilla" }).click();
  await page.waitForURL(/\/admin\/plantillas-ticket$/);
  await expect(page.getByText(NAME)).toBeVisible();

  await page.goto("/tickets");
  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  await page.locator("#new-ticket-template").fill(NAME);
  await page.getByRole("option", { name: new RegExp(NAME) }).click();
  await expect(page.getByText(/Se crearán 3 subtareas/)).toBeVisible();
  await expect(page.locator("#new-ticket-title")).toHaveValue(
    "Alta de VPN para el cliente",
  );
  for (const [id, text] of [
    ["new-ticket-customerId", "Banco Andino"],
    ["new-ticket-cityId", "La Paz"],
  ]) {
    await page.locator(`#${id}`).fill(text);
    await page
      .getByRole("option", { name: new RegExp(text) })
      .first()
      .click();
  }
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Crear ticket" })
    .click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);
  await page.getByRole("tab", { name: /Subtareas/ }).click();
  const rows = page.getByRole("tabpanel").locator("li");
  for (const [index, title] of SUBTASKS.entries())
    await expect(rows.nth(index)).toContainText(title);
});
