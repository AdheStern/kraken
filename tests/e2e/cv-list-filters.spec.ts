// tests/e2e/cv-list-filters.spec.ts
// Filtros del listado de CV (AGENTS.md §5, decisión 2026-11-23): el vendedor filtra, los filtros siguen al volver
// de un CV, «Borrar filtros» los quita sin que vuelvan y volver a la página 1 o a las filas por defecto no repone
// lo recordado. «Exportar Excel» descarga lo filtrado con las columnas de la tabla (decisión 2026-12-31).
import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";
import { storageFor } from "./users";

test.use({ storageState: storageFor("gg") });

test("los filtros se mantienen al volver de un CV y se borran con un botón", async ({
  page,
}) => {
  await page.goto("/cv");
  const seller = page.getByRole("combobox", { name: "Filtrar por vendedor" });
  await seller.click();
  await page.getByRole("option", { name: /Ana Comercial/ }).click();
  await expect(page).toHaveURL(/vendedor=/);
  await page.getByRole("searchbox", { name: "Buscar CV" }).fill("LP");
  await expect(page).toHaveURL(/q=LP/);

  await page.locator('main a[href^="/cv/"]').first().click();
  await expect(page).toHaveURL(/\/cv\/[0-9a-f-]{36}/);
  await page.getByRole("link", { name: "Control de Venta" }).first().click();
  await expect(page).toHaveURL(/vendedor=.*q=LP|q=LP.*vendedor=/);
  await expect(seller).toHaveValue(/Ana Comercial/);
  await expect(page.getByRole("searchbox", { name: "Buscar CV" })).toHaveValue(
    "LP",
  );

  await page.getByRole("button", { name: "Borrar filtros" }).click();
  await expect(page).not.toHaveURL(/vendedor=|q=/);
  // POR QUÉ: la opción vacía se ve como placeholder, para que lo escrito no se sume a ella.
  await expect(seller).toHaveValue("");
  await expect(seller).toHaveAttribute("placeholder", "Todos los vendedores");
  await page.goto("/cv");
  await expect(
    page.getByRole("button", { name: "Borrar filtros" }),
  ).toHaveCount(0);
  await expect(page).not.toHaveURL(/vendedor=/);
});

// TRAMPA reproducida: volver a la página 1 o a las filas por defecto deja «/cv» a secas, que reponía lo recordado.
test("volver a las filas por defecto no repone las recordadas", async ({
  page,
}) => {
  await page.goto("/cv");
  const pageSize = page.getByRole("combobox", { name: "Filas por página" });
  await pageSize.click();
  await page.getByRole("option", { name: "10 por página" }).click();
  await expect(page).toHaveURL(/filas=10/);

  await pageSize.click();
  await page.getByRole("option", { name: "25 por página" }).click();
  await expect(pageSize).toHaveValue("25 por página");
  await page.waitForTimeout(500);
  await expect(page).not.toHaveURL(/filas=/);
  await expect(pageSize).toHaveValue("25 por página");
});

test("«Exportar Excel» descarga las filas y columnas del listado filtrado", async ({
  page,
}) => {
  await page.goto("/cv?q=LP&filas=10");
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  const headers = await table.getByRole("columnheader").allInnerTexts();
  const firstCode = await page
    .locator('main a[href^="/cv/"]')
    .first()
    .innerText();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Exportar Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Controles de Venta.xlsx");
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await file.path());
  const sheet = book.worksheets[0];
  const exported = (sheet.getRow(1).values as string[]).slice(1);
  // POR QU�: los encabezados ordenables llevan texto para lectores de pantalla (�, ordenar ascendente�).
  expect(exported).toEqual(
    headers.map((h) => h.replace(/\s*, ordenar[\s\S]*$/, "").trim()),
  );
  expect(sheet.getCell("A2").value).toBe(firstCode.trim());
});
