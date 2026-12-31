// tests/e2e/ticket-docs.spec.ts
// Documentación desde el ticket (AGENTS.md §2.10, §11; decisión 2026-12-09): el coordinador enlaza un ticket de
// Banco Andino con un proyecto de documentación del cliente, lo resuelve y escribe una lección aprendida que el
// proyecto muestra con su ticket.
import { type Browser, expect, type Page, test } from "@playwright/test";
import { type E2E_USERS, storageFor } from "./users";

test.describe.configure({ mode: "serial" });

const STAMP = Date.now();
const PHASE = `Cierre E2E ${STAMP}`;
const PROJECT = `Documentación E2E ${STAMP}`;
const TICKET = `Ticket con lección E2E ${STAMP}`;
const LESSON = `Revisar la UPS ${STAMP}`;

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

test("el administrador crea la fase y el coordinador el proyecto", async ({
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
});

test("el coordinador enlaza el ticket, lo resuelve y escribe la lección", async ({
  browser,
}) => {
  const page = await as(browser, "coordinador");
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  await pick(page, "new-ticket-customerId", "Banco Andino");
  await pick(page, "new-ticket-cityId", "La Paz");
  await page.locator("#new-ticket-title").fill(TICKET);
  await page.locator("#new-ticket-description").fill("Corte de energía.");
  await pick(page, "new-ticket-areas", "DIMAHELP");
  await pick(page, "new-ticket-ownerId", "Elena");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Crear ticket" })
    .click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);

  await page.getByRole("tab", { name: /Documentación/ }).click();
  await pick(page, "ticket-doc-projects-pick", PROJECT);
  await page.getByRole("button", { name: "Enlazar proyecto" }).click();
  await expect(page.getByRole("link", { name: PROJECT })).toBeVisible();
  await expect(
    page.getByText(/con el ticket resuelto o cerrado/),
  ).toBeVisible();

  await page.getByRole("button", { name: "Trabajar" }).click();
  await page.getByRole("button", { name: "Marcar resuelto" }).click();
  await expect(
    page.locator('[data-slot="badge"]', { hasText: /^Resuelto$/ }),
  ).toBeVisible();

  await page.getByRole("tab", { name: /Documentación/ }).click();
  await page
    .getByRole("button", { name: "Escribir lección aprendida" })
    .click();
  const dialog = page.getByRole("dialog");
  await pick(page, "ticket-lesson-phase", PHASE);
  await dialog.locator("#ticket-lesson-title").fill(LESSON);
  await dialog
    .getByRole("textbox", { name: /Qué pasó/ })
    .fill("Cargar la UPS antes del corte.");
  await dialog.getByRole("button", { name: "Guardar lección" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: LESSON, exact: true }),
  ).toBeVisible();

  await page.getByRole("link", { name: PROJECT }).click();
  await page.waitForURL(/\/documentacion\/[0-9a-f-]{36}$/);
  await page.getByRole("tab", { name: PHASE }).click();
  const phase = page.getByRole("region", { name: PHASE });
  await expect(
    phase.getByRole("button", { name: LESSON, exact: true }),
  ).toBeVisible();
  await expect(
    phase.getByText(/Desde el ticket (SOP|PRY)\d{2}-\d+/),
  ).toBeVisible();
});
