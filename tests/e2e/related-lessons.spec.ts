// tests/e2e/related-lessons.spec.ts
// Lecciones relacionadas en el ticket (AGENTS.md §2.10, §11; decisión 2026-12-10): una lección escrita en un
// proyecto de documentación aparece en la pestaña Documentación de un ticket parecido y se abre desde ahí.
import { type Browser, expect, type Page, test } from "@playwright/test";
import { type E2E_USERS, storageFor } from "./users";

test.describe.configure({ mode: "serial" });

const STAMP = Date.now();
const WORD = `Zorvak${STAMP}`;
const PHASE = `Operación E2E ${STAMP}`;
const PROJECT = `Lecciones E2E ${STAMP}`;
const LESSON = `Reinicio del ${WORD}`;

async function as(browser: Browser, role: keyof typeof E2E_USERS) {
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

test("la ingeniera escribe una lección en un proyecto de documentación", async ({
  browser,
}) => {
  const admin = await as(browser, "admin");
  await admin.goto("/admin/fases-documentacion");
  await admin.getByLabel("Nombre de la nueva fase").fill(PHASE);
  await admin.getByRole("button", { name: "Agregar" }).click();
  await expect(admin.getByText(PHASE)).toBeVisible();

  const page = await as(browser, "coordinador");
  await page.goto("/documentacion");
  await page.getByRole("link", { name: "Nuevo proyecto" }).click();
  await page.locator("#doc-new-name").fill(PROJECT);
  await pick(page, "doc-new-customer", "Banco Andino");
  await pick(page, "doc-new-owner", "Elena Ingeniera");
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await page.waitForURL(/\/documentacion\/[0-9a-f-]{36}$/);
  await page.getByRole("tab", { name: PHASE }).click();
  const phase = page.getByRole("region", { name: PHASE });
  await phase.getByRole("button", { name: "Lección aprendida" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Título").fill(LESSON);
  await dialog
    .getByRole("textbox", { name: /Qué pasó/ })
    .fill("Actualizar el firmware antes de reiniciar.");
  await dialog.getByRole("button", { name: "Guardar lección" }).click();
  await expect(dialog).toBeHidden();
});

test("el ticket parecido la muestra entre sus lecciones relacionadas", async ({
  browser,
}) => {
  const page = await as(browser, "coordinador");
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  await pick(page, "new-ticket-customerId", "Banco Andino");
  await pick(page, "new-ticket-cityId", "La Paz");
  await page.locator("#new-ticket-title").fill(`El ${WORD} se reinicia`);
  await page.locator("#new-ticket-description").fill("Pasa cada noche.");
  await pick(page, "new-ticket-areas", "DIMAHELP");
  await pick(page, "new-ticket-ownerId", "Elena");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Crear ticket" })
    .click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);

  await page.getByRole("tab", { name: /Documentación/ }).click();
  const related = page.getByRole("region", { name: "Lecciones relacionadas" });
  await expect(
    related.getByRole("link", { name: `${PROJECT} · ${PHASE}` }),
  ).toBeVisible();
  await related.getByRole("button", { name: LESSON, exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("textbox")).toContainText(
    "Actualizar el firmware",
  );
});
