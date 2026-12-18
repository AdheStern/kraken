// src/server/assets/import-asset-rows.ts
// Carga inicial de equipos (AGENTS.md §2.12): cada fila ya validada se resuelve contra los catálogos (tipo, ciudad,
// marca, persona por correo) y pasa por el alta normal y, si alguien ya lo tiene, por la entrega normal. Cada fila va en su
// transacción: una que falla no deshace las demás y su error vuelve con su número de fila.
import type { AssetImportRow } from "@/domain/assets/parse-asset-import-rows";
import { toActionError } from "@/server/action-errors";
import { prisma, runInTransaction } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { assignAsset } from "./assign-asset";
import { type NewAsset, registerAsset } from "./register-asset";

export type AssetImportResult = { row: number; tag?: string; error?: string };

export async function importAssetRows(
  actorId: string,
  rows: readonly AssetImportRow[],
): Promise<AssetImportResult[]> {
  const catalogs = await loadCatalogs();
  const results: AssetImportResult[] = [];
  for (const row of rows) {
    try {
      const tag = await runInTransaction(async (tx) => {
        const { asset, custodianId } = toNewAsset(
          row,
          catalogs,
          await personId(row),
        );
        const created = await registerAsset(tx, actorId, asset);
        if (custodianId)
          await assignAsset(tx, actorId, {
            assetId: created.id,
            custodianId,
            reason: "Carga inicial",
          });
        return created.tag;
      });
      results.push({ row: row.row, tag });
    } catch (error) {
      // POR QUÉ: toActionError da el motivo (regla del activo, dato repetido, número fuera de rango) y deja en
      // el log lo inesperado, en vez de un «No se pudo cargar» sin rastro.
      const result = toActionError(error, "importAssetRows");
      results.push({
        row: row.row,
        error: result.ok ? undefined : result.error.message,
      });
    }
  }
  return results;
}

type Catalogs = Awaited<ReturnType<typeof loadCatalogs>>;

async function loadCatalogs() {
  const [categories, cities, brands, types] = await Promise.all([
    prisma.assetCategory.findMany({
      where: { isActive: true, tracking: "UNIDAD" },
    }),
    prisma.city.findMany({ where: { isActive: true } }),
    prisma.technology.findMany({ where: { isActive: true } }),
    prisma.componentType.findMany({
      where: { code: { in: ["CPU", "RAM", "DISCO"] } },
    }),
  ]);
  const byCode = (code: string) =>
    types.find((t) => t.code === code)?.id ?? null;
  return {
    categories,
    cities,
    brands,
    cpu: byCode("CPU"),
    ram: byCode("RAM"),
    disk: byCode("DISCO"),
  };
}

async function personId(row: AssetImportRow): Promise<string | null> {
  if (!row.custodianEmail) return null;
  const user = await prisma.user.findFirst({
    where: { email: { equals: row.custodianEmail, mode: "insensitive" } },
    select: { id: true },
  });
  if (!user)
    throw new AssetRuleError(
      "VALIDATION",
      `No hay nadie con el correo ${row.custodianEmail}.`,
    );
  return user.id;
}

function toNewAsset(
  row: AssetImportRow,
  c: Catalogs,
  custodianId: string | null,
) {
  const { categoryId, cityId, brandId } = resolvePlace(row, c);
  const asset: NewAsset = {
    categoryId,
    cityId,
    brandId,
    model: row.model,
    serial: row.serial,
    purchasedOn: null,
    warrantyUntil: null,
    itProfile: {
      hostname: row.hostname,
      operatingSystem: row.operatingSystem,
      osVersion: null,
      isDomainJoined: row.isDomainJoined,
      domain: null,
      isDiskEncrypted: null,
      antivirus: null,
      notes: null,
    },
    components: toPieces(row, c),
  };
  return { asset, custodianId };
}

// TRAMPA: «LP», «La Paz» y «la paz» son la misma ciudad; la comparación ignora mayúsculas y tildes.
function resolvePlace(row: AssetImportRow, c: Catalogs) {
  const same = (a: string, b: string) =>
    a.localeCompare(b, "es", { sensitivity: "base" }) === 0;
  const category = c.categories.find((x) => same(x.name, row.category));
  if (!category)
    throw new AssetRuleError(
      "VALIDATION",
      `No existe el tipo de equipo «${row.category}».`,
    );
  const city = c.cities.find(
    (x) => same(x.code, row.city) || same(x.name, row.city),
  );
  if (!city)
    throw new AssetRuleError(
      "VALIDATION",
      `No existe la ciudad «${row.city}».`,
    );
  const brand = row.brand
    ? c.brands.find((x) => same(x.name, row.brand ?? ""))
    : null;
  if (brand === undefined)
    throw new AssetRuleError(
      "VALIDATION",
      `La marca «${row.brand}» no está en el catálogo de tecnologías; pide al administrador del sistema que la agregue.`,
    );
  return {
    categoryId: category.id,
    cityId: city.id,
    brandId: brand?.id ?? null,
  };
}

function toPieces(row: AssetImportRow, c: Catalogs) {
  const piece = (
    typeId: string | null,
    model: string | null,
    capacityGb: number | null,
  ) => {
    if (!typeId)
      throw new AssetRuleError(
        "VALIDATION",
        "Faltan los tipos de pieza base (CPU, RAM, DISCO).",
      );
    return {
      componentTypeId: typeId,
      brandId: null,
      model,
      capacityGb,
      serial: null,
    };
  };
  return [
    ...(row.cpu ? [piece(c.cpu, row.cpu, null)] : []),
    ...row.ramGb.map((gb) => piece(c.ram, null, gb)),
    ...row.diskGb.map((gb) => piece(c.disk, null, gb)),
  ];
}
