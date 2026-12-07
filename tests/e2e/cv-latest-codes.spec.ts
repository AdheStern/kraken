// tests/e2e/cv-latest-codes.spec.ts
// Guía de numeración en el listado de CV (AGENTS.md §2.1, decisión 2026-12-07): el comercial, que solo ve sus CV,
// ve el último código asignado del año en cada ciudad, sin nada más del CV.
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("comercial") });

test("el comercial ve el último código de CV de cada ciudad", async ({
  page,
}) => {
  await page.goto("/cv");
  const guide = page.getByTestId("latest-cv-codes");
  await expect(guide).toContainText("Últimos CV creados:");
  await expect(guide).toContainText(/\d{3,}LP-\d{2}/);
});
