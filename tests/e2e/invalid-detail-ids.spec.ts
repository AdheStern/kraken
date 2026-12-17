// tests/e2e/invalid-detail-ids.spec.ts
// Un enlace de detalle con un id que no es uuid (mal copiado o truncado) responde «no encontrado», no un error
// del servidor (AGENTS.md §5, estados vacíos y errores).
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

const NOT_FOUND = "No encontramos esta página.";

test.describe("personal", () => {
  test.use({ storageState: storageFor("gg") });

  for (const path of [
    "/cv/132LP-25",
    "/cv/132LP-25/comparar",
    "/activos/DIMA-00012",
    "/activos/piezas/abc",
    "/horas/clientes/abc",
  ])
    test(`${path} da no encontrado`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByText(NOT_FOUND)).toBeVisible();
    });

  for (const path of [
    "/api/cv/abc/export.xlsx",
    "/api/cv/attachments/abc",
    "/api/tickets/attachments/abc",
  ])
    test(`${path} responde 404`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(404);
    });
});

test.describe("portal del cliente", () => {
  test.use({ storageState: storageFor("cliente") });

  test("/cliente/tickets/abc da no encontrado", async ({ page }) => {
    await page.goto("/cliente/tickets/abc");
    await expect(page.getByText(NOT_FOUND)).toBeVisible();
  });
});
