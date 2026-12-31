// tests/e2e/canned-responses.spec.ts
// Respuestas predefinidas (AGENTS.md §2.6, §11; decisión 2026-12-10): el coordinador crea una de su área en
// Administración y la usa al comentar un ticket: el texto llega completado, editable y como respuesta al cliente.
import { expect, type Page, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("coordinador") });

const NAME = `Pedido recibido E2E ${Date.now()}`;
const TITLE = `Ticket con respuesta predefinida ${Date.now()}`;

async function pick(page: Page, id: string, text: string) {
  await page.locator(`#${id}`).fill(text);
  await page
    .getByRole("option", { name: new RegExp(text) })
    .first()
    .click();
}

test("el coordinador crea una respuesta y la usa en un comentario", async ({
  page,
}) => {
  await page.goto("/admin");
  await page.getByRole("link", { name: /Respuestas predefinidas/ }).click();
  await page.getByRole("button", { name: "Nueva respuesta" }).click();
  await page.locator("#canned-name").fill(NAME);
  await page
    .locator("#canned-body")
    .fill("Hola {{cliente}}: recibimos el ticket {{numero}} ({{titulo}}).");
  await page.getByRole("button", { name: "Guardar respuesta" }).click();
  await page.waitForURL(/\/admin\/respuestas-predefinidas$/);
  await expect(page.getByText(NAME)).toBeVisible();

  await page.goto("/tickets");
  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  await pick(page, "new-ticket-customerId", "Banco Andino");
  await pick(page, "new-ticket-cityId", "La Paz");
  await pick(page, "new-ticket-areas", "DIMAHELP");
  await page.locator("#new-ticket-title").fill(TITLE);
  await page.locator("#new-ticket-description").fill("Prueba E2E.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Crear ticket" })
    .click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);

  await page.getByRole("tab", { name: /Comentarios/ }).click();
  await page.getByRole("button", { name: "Respuesta predefinida" }).click();
  await page.getByRole("menuitem", { name: new RegExp(NAME) }).click();
  const body = page.locator("[data-comment-body]");
  await expect(body).toHaveValue(
    new RegExp(
      `^Hola Banco Andino.*: recibimos el ticket SOP\\d{2}-\\d+ \\(${TITLE}\\)\\.$`,
    ),
  );
  await expect(
    page.getByRole("checkbox", { name: /Respuesta al cliente/ }),
  ).toBeChecked();
  await body.fill(`${await body.inputValue()} Te escribimos pronto.`);
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText(/Te escribimos pronto\./)).toBeVisible();
  await expect(page.getByText("Al cliente").first()).toBeVisible();
});
