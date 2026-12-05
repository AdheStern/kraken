// tests/e2e/asset-device-scan.spec.ts
// Alta desde el script de registro de equipos (AGENTS.md §2.12, decisión 2026-12-05): TI pega los datos que copia
// el script, el formulario se llena con la ficha de TI y las piezas, registra y, si vuelve a pegar el mismo equipo,
// Kraken dice que ya existe en vez de duplicarlo.
import { expect, test } from "@playwright/test";
import { storageFor } from "./users";

test.use({ storageState: storageFor("ti") });

const SERIAL = `E2E-SCAN-${Date.now()}`;
const SCAN = JSON.stringify({
  k: "kraken-equipo",
  v: 1,
  pc: {
    mf: "HP Inc.",
    md: "EliteBook 840 G8",
    sn: SERIAL,
    ch: [10],
    hn: "LPZ-NB-E2E",
    os: "Microsoft Windows 11 Pro",
    osv: "10.0.26100",
    dom: null,
    bl: true,
    av: "Microsoft Defender Antivirus",
  },
  cpu: [{ md: "11th Gen Intel(R) Core(TM) i5-1145G7 @ 2.60GHz" }],
  ram: [{ mf: "80AD000080AD", pn: "HMA82GS6DJR8N", sn: "R1", b: 2 ** 34 }],
  dsk: [{ mf: "Marca E2E sin catálogo", md: "SSD 256", sn: "D1", b: 256e9 }],
  bat: [],
  gpu: [],
});

async function paste(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Pegar datos" }).click();
  await page.getByLabel("Datos del equipo", { exact: true }).fill(SCAN);
  await page.getByRole("button", { name: "Usar estos datos" }).click();
}

test("TI llena el alta con los datos del script y no duplica el equipo", async ({
  page,
}) => {
  await page.goto("/activos/nuevo");
  await paste(page);
  await expect(page.locator("#asset-serial")).toHaveValue(SERIAL);
  await expect(page.locator("#asset-model")).toHaveValue("EliteBook 840 G8");
  await expect(page.getByLabel("Capacidad en GB").nth(1)).toHaveValue("16");
  await expect(
    page.getByText("Marca leída: «Marca E2E sin catálogo»"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Registrar activo" }).click();
  await page.waitForURL(/\/activos\?q=/);

  await page.goto("/activos/nuevo");
  await paste(page);
  await expect(
    page.getByText(`El serial ${SERIAL} ya está registrado`),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Abrir su ficha" }),
  ).toBeVisible();
  await expect(page.locator("#asset-serial")).toHaveValue("");
});
