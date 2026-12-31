// tests/e2e/engineer-workload.spec.ts
// Atenciones y calendario de la semana con los datos demo (AGENTS.md §6, decisión 2026-12-10): el coordinador ve
// las atenciones del equipo, el calendario con los tickets trabajados por día y las atenciones de una ingeniera.
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("coordinador") });

test("el coordinador ve las atenciones del equipo, el calendario de la semana y las de una ingeniera", async ({
  page,
}) => {
  await page.goto("/tableros/ingenieros");
  const team = page.getByRole("region", { name: "Atenciones del equipo" });
  await expect(team).toBeVisible();
  await expect(team.getByRole("img")).toHaveAttribute(
    "aria-label",
    /^Atenciones del equipo: /,
  );
  await team.getByRole("button", { name: /Más atenciones en:/ }).click();
  await expect(team.getByRole("listitem").first()).toBeVisible();

  await page.getByRole("link", { name: "Carga de la semana" }).click();
  await page.waitForURL(/vista=carga/);
  await expect(page.getByText(/^Semana del /)).toBeVisible();
  const calendar = page.getByRole("table", {
    name: "Tickets trabajados por día y trabajo abierto de cada ingeniero",
  });
  await expect(
    calendar.getByRole("columnheader", { name: "Tickets abiertos" }),
  ).toBeVisible();
  // La semana en curso no deja ir a una futura.
  await expect(page.getByRole("link", { name: "Siguiente" })).toHaveCount(0);
  // POR QUÉ: los registros demo son relativos al día de la siembra; se retrocede hasta la semana que los tiene.
  const chips = calendar.locator('a[href^="/tickets/"]');
  for (let back = 0; back < 12 && (await chips.count()) === 0; back++) {
    const previous = page.url();
    await page.getByRole("link", { name: "Anterior" }).click();
    await page.waitForURL((url) => url.href !== previous);
  }
  await expect(chips.first()).toHaveText(/^(SOP|PRY)\d{2}-\d+/);

  await calendar.getByRole("link", { name: "Elena Ingeniera (demo)" }).click();
  await page.waitForURL(/\/tableros\/ingenieros\/[0-9a-f-]{36}/);
  const own = page.getByRole("region", { name: "Actividad del último año" });
  await expect(own.getByRole("img")).toHaveAttribute(
    "aria-label",
    /^Actividad del último año: /,
  );
  // REGLA: sin montos en el tablero de ingenieros (regla 12).
  expect(await page.content()).not.toContain("US$");
});
