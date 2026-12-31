// tests/e2e/ticket-schedule.spec.ts
// «Programado para» (AGENTS.md §2.6, decisión 2026-12-31): el coordinador crea un ticket para otro día, lo ve en su
// cabecera y luego le quita la fecha.
import { expect, test } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";
import { storageFor } from "./users";

test.use({ storageState: storageFor("coordinador") });

test("el coordinador programa un ticket al crearlo y le quita la fecha", async ({
  page,
}) => {
  const nextWeek = formatInTimeZone(
    Date.now() + 7 * 86_400_000,
    "America/La_Paz",
    "dd/MM/yyyy",
  );
  await page.goto("/tickets");
  await page.getByRole("button", { name: "Nuevo ticket" }).click();
  for (const [id, text] of [
    ["new-ticket-customerId", "Banco Andino"],
    ["new-ticket-cityId", "La Paz"],
    ["new-ticket-areas", "DIMAHELP"],
  ]) {
    await page.locator(`#${id}`).fill(text);
    await page
      .getByRole("option", { name: new RegExp(text) })
      .first()
      .click();
  }
  await page.locator("#new-ticket-title").fill(`Migración E2E ${Date.now()}`);
  await page.locator("#new-ticket-description").fill("Coordinado por correo.");
  const create = page
    .getByRole("dialog")
    .getByRole("button", { name: "Crear ticket" });
  await page.locator("#new-ticket-scheduledFor").fill(nextWeek);
  await page.locator("#new-ticket-scheduledFor").press("Tab");
  await create.click();
  await expect(page.getByText(/Completa la fecha y la hora/)).toBeVisible();
  await page.locator("#new-ticket-scheduledFor-time").fill("14:00");
  await create.click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]{36}$/);

  const fact = page
    .locator("dt", { hasText: "Programado para" })
    .filter({ visible: true });
  await expect(fact).toHaveCount(1);
  await page.getByRole("button", { name: "Cambiar fecha programada" }).click();
  await expect(page.locator("#ticket-scheduled-for")).toHaveValue(nextWeek);
  await page.getByRole("button", { name: "Quitar la fecha" }).click();
  await expect(fact).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Programar", exact: true }),
  ).toBeVisible();
});
