// tests/e2e/idle-sign-out.spec.ts
// Cierre de sesión por inactividad (AGENTS.md §2.11; R5): la cuenta de emergencia ve el aviso el último minuto,
// puede seguir conectada y, sin actividad, vuelve al login; el personal que entra con Microsoft no se ve afectado.
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.describe("cuenta con contraseña", () => {
  test.use({ storageState: storageFor("admin") });

  test("avisa, deja seguir y cierra tras el plazo", async ({ page }) => {
    // POR QUÉ: la sesión emitida la comparten otras pruebas; se simula el cierre sin revocarla.
    // POR QUÉ: la sesión emitida la comparten otras pruebas; se simula el cierre borrando solo la cookie de este
    // contexto, sin revocarla en la base.
    await page.route("**/api/auth/sign-out", async (route) => {
      await page.context().clearCookies();
      await route.fulfill({ json: { success: true } });
    });
    await page.clock.install();
    await page.goto("/inicio");
    // POR QUÉ: el aviso cuenta desde que se monta; adelantar el reloj antes no lo pondría a prueba.
    await page.waitForFunction(() =>
      localStorage.getItem("kraken:ultima-actividad"),
    );
    await page.clock.fastForward("00:59:05");
    const dialog = page.getByRole("dialog", { name: "¿Sigues ahí?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Seguir conectado" }).click();
    await expect(dialog).toBeHidden();

    await page.clock.fastForward("01:00:05");
    await page.waitForURL(/\/login\?.*motivo=inactividad/);
    await expect(
      page.getByText("Cerramos tu sesión por inactividad"),
    ).toBeVisible();
  });
});

test.describe("personal con Microsoft", () => {
  test.use({ storageState: storageFor("coordinador") });

  test("no se cierra por inactividad", async ({ page }) => {
    await page.clock.install();
    await page.goto("/inicio");
    await page.clock.fastForward("01:05:00");
    await expect(
      page.getByRole("dialog", { name: "¿Sigues ahí?" }),
    ).toHaveCount(0);
    await expect(page).toHaveURL(/\/inicio/);
  });
});
