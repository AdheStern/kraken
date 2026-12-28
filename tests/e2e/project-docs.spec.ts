// tests/e2e/project-docs.spec.ts
// Proyecto de tickets enlazado con la documentación (AGENTS.md §2.10, §11; decisión 2026-12-10): el coordinador
// enlaza un proyecto de tickets de Banco Andino con un proyecto de documentación del cliente; su ticket lo hereda
// sin poder quitarlo y la documentación muestra el proyecto de tickets.
import { expect, type Page, test } from "@playwright/test";
import { storageFor } from "./users";

const STAMP = Date.now();
const DOC = `Documentación heredada E2E ${STAMP}`;
const PROJECT = `Proyecto con documentación E2E ${STAMP}`;
const TICKET = `Ticket que hereda E2E ${STAMP}`;

test.use({ storageState: storageFor("coordinador") });

async function pick(page: Page, id: string, text: string) {
  await page.locator(`#${id}`).fill(text);
  await page
    .getByRole("option", { name: new RegExp(text) })
    .first()
    .click();
}

test("el ticket hereda la documentación de su proyecto", async ({ page }) => {
  await page.goto("/documentacion");
  await page.getByRole("link", { name: "Nuevo proyecto" }).click();
  await page.locator("#doc-new-name").fill(DOC);
  await pick(page, "doc-new-customer", "Banco Andino");
  await pick(page, "doc-new-owner", "Elena Ingeniera");
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await page.waitForURL(/\/documentacion\/[0-9a-f-]{36}$/);
  const docUrl = new URL(page.url()).pathname;

  await page.goto("/tickets/proyectos");
  await page.getByRole("button", { name: "Nuevo proyecto" }).click();
  await page.locator("#new-project-name").fill(PROJECT);
  await pick(page, "new-project-customer", "Banco Andino");
  await pick(page, "new-project-areas", "DIMAHELP");
  await page.getByRole("button", { name: "Crear proyecto" }).click();
  await page.getByRole("link", { name: PROJECT }).click();
  await page.waitForURL(/\/tickets\/proyectos\/[0-9a-f-]{36}$/);
  const projectUrl = new URL(page.url()).pathname;

  await page.goto(`${projectUrl}?pestana=documentacion`);
  await pick(page, "project-doc-projects-pick", DOC);
  await page.getByRole("button", { name: "Enlazar proyecto" }).click();
  await expect(page.getByRole("link", { name: DOC })).toBeVisible();

  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  await pick(page, "new-ticket-cityId", "La Paz");
  await page.locator("#new-ticket-title").fill(TICKET);
  await page.locator("#new-ticket-description").fill("Desde el proyecto.");
  await page.getByRole("button", { name: "Crear ticket" }).click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}\?volver=/);
  await page.getByRole("tab", { name: /Documentación/ }).click();
  await expect(page.getByRole("link", { name: DOC })).toBeVisible();
  await expect(page.getByText(`Desde el proyecto ${PROJECT}`)).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Quitar el enlace con ${DOC}` }),
  ).toHaveCount(0);

  await page.goto(docUrl);
  const section = page.getByRole("region", { name: "Proyectos de tickets" });
  await expect(section.getByRole("link", { name: PROJECT })).toBeVisible();
});
