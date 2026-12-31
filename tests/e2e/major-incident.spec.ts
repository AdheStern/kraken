// tests/e2e/major-incident.spec.ts
// Incidente mayor (AGENTS.md §2.6, §2.11; decisión 2026-12-10): el coordinador lo crea, abre un ticket por cada
// cliente afectado, publica una actualización y lo resuelve; mientras está activo, la cuenta del portal de una de
// las empresas ve el aviso con la actualización y sus tickets, y nunca las notas internas.
import { expect, type Page, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("coordinador") });

const TITLE = `Caída del correo E2E ${Date.now()}`;
const UPDATE = "El proveedor confirmó el corte; estimamos volver a las 18:00.";
const INTERNAL = "Nota interna que el cliente no debe ver.";

async function pick(page: Page, id: string, text: string) {
  await page.locator(`#${id}`).fill(text);
  await page
    .getByRole("option", { name: new RegExp(text) })
    .first()
    .click();
}

test("el coordinador lleva un incidente mayor y el portal ve el aviso", async ({
  page,
  browser,
}) => {
  await page.goto("/tickets");
  await page.getByRole("link", { name: "Incidentes" }).click();
  await page.getByRole("button", { name: "Nuevo incidente" }).click();
  await page.locator("#incident-title").fill(TITLE);
  await pick(page, "incident-areas", "DIMAHELP");
  await page
    .locator("#incident-public")
    .fill("El correo en la nube no responde.");
  await page.locator("#incident-notes").fill(INTERNAL);
  await page.getByRole("button", { name: "Crear incidente" }).click();
  await page.waitForURL(/\/tickets\/incidentes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();

  await page
    .getByRole("button", { name: "Crear tickets para clientes" })
    .click();
  const dialog = page.getByRole("dialog");
  await pick(page, "incident-customers", "Cooperativa Chiquitana");
  await pick(page, "incident-customers", "Clínica del Valle");
  await pick(page, "incident-city", "Santa Cruz");
  await pick(page, "incident-owner", "Elena Ingeniera");
  await dialog.getByRole("button", { name: "Crear 2 tickets" }).click();
  await expect(dialog).toBeHidden();
  const table = page.getByRole("table");
  await expect(table.getByText(/Cooperativa Chiquitana/)).toBeVisible();
  await expect(table.getByText(/Clínica del Valle/)).toBeVisible();

  await page.locator("#incident-update-body").fill(UPDATE);
  await page.getByRole("button", { name: "Publicar actualización" }).click();
  await expect(page.getByText("Publicada en 2 tickets.")).toBeVisible();

  const portal = await browser.newContext({
    storageState: storageFor("cliente"),
  });
  const customerPage = await portal.newPage();
  await customerPage.goto("/cliente");
  const notice = customerPage.getByRole("region", {
    name: `Incidente en curso: ${TITLE}`,
  });
  await expect(notice).toBeVisible();
  await expect(notice.getByText(UPDATE)).toBeVisible();
  await expect(
    notice.getByRole("link", { name: /^(SOP|PRY)\d{2}-\d+/ }),
  ).toHaveCount(1);
  await expect(customerPage.getByText(INTERNAL)).toHaveCount(0);
  await expect(customerPage.getByText(/Clínica del Valle/)).toHaveCount(0);

  await page.getByRole("button", { name: "Resolver incidente" }).click();
  await expect(page.getByText(/2 tickets pasarán a resuelto/)).toBeVisible();
  await page
    .locator("#incident-summary")
    .fill("El proveedor restableció el servicio.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Resolver", exact: true })
    .click();
  await expect(page.getByRole("table").getByText("Resuelto")).toHaveCount(2);

  await customerPage.reload();
  await expect(
    customerPage.getByText(`Incidente en curso: ${TITLE}`),
  ).toHaveCount(0);
  await portal.close();
});
