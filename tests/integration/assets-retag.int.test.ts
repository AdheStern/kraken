// tests/integration/assets-retag.int.test.ts
// Cambio de etiqueta de un activo (AGENTS.md §2.12, decisión 2026-12-04): CAMBIO_ETIQUETA con la anterior y la
// nueva, ninguna etiqueta se reutiliza y el correlativo automático salta las que TI puso a mano.
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  allocateAssetTag,
  toAssetTag,
} from "@/server/assets/allocate-asset-tag";
import { changeAssetTag } from "@/server/assets/change-asset-tag";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();
// POR QUÉ: números altos y al azar para no chocar con las etiquetas de otras pruebas.
const freeTag = () => toAssetTag(randomInt(1_000_000, 9_999_999));

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Laptop ${code()}` },
  });
  const asset = (tag: string) =>
    db.asset.create({
      data: {
        tag,
        categoryId: category.id,
        status: "EN_ALMACEN",
        warehouseId: warehouse.id,
      },
    });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { asset, tiId: ti.id };
}

const retag = (actorId: string, assetId: string, tag: string) =>
  db.$transaction((tx) =>
    changeAssetTag(tx, actorId, { assetId, tag, reason: "Etiqueta física" }),
  );

describe("cambio de etiqueta", () => {
  it("cambia la etiqueta y deja el movimiento con la anterior y la nueva", async () => {
    const f = await fixture();
    const before = freeTag();
    const after = freeTag();
    const a = await f.asset(before);
    await retag(f.tiId, a.id, after);
    const saved = await db.asset.findUniqueOrThrow({ where: { id: a.id } });
    expect(saved.tag).toBe(after);
    const move = await db.assetMovement.findFirstOrThrow({
      where: { assetId: a.id, kind: "CAMBIO_ETIQUETA" },
      include: { operation: true },
    });
    expect(move).toMatchObject({ tagBefore: before, tagAfter: after });
    expect(move.operation).toMatchObject({
      kind: "ETIQUETA",
      actorId: f.tiId,
      reason: "Etiqueta física",
    });
  });

  it("no toma la etiqueta de otro equipo ni una que otro tuvo antes", async () => {
    const f = await fixture();
    const a = await f.asset(freeTag());
    const b = await f.asset(freeTag());
    await expect(retag(f.tiId, a.id, b.tag)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const old = a.tag;
    await retag(f.tiId, a.id, freeTag());
    await expect(retag(f.tiId, b.id, old)).rejects.toThrow(/no se reutiliza/);
  });

  it("la misma etiqueta o un equipo dado de baja no cambian", async () => {
    const f = await fixture();
    const a = await f.asset(freeTag());
    await expect(retag(f.tiId, a.id, a.tag)).rejects.toMatchObject({
      code: "VALIDATION",
    });
    await db.asset.update({ where: { id: a.id }, data: { status: "BAJA" } });
    await expect(retag(f.tiId, a.id, freeTag())).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
  });

  it("el correlativo salta las etiquetas que ya están tomadas", async () => {
    const f = await fixture();
    const tag = await db.$transaction(async (tx) => {
      // POR QUÉ: bloquea el correlativo para que otra prueba no asigne en medio.
      await tx.$executeRaw`INSERT INTO activos.correlativo_etiqueta (id, ultimo_numero) VALUES (1, 0) ON CONFLICT (id) DO NOTHING`;
      const [row] = await tx.$queryRaw<{ ultimo_numero: number }[]>`
        SELECT ultimo_numero FROM activos.correlativo_etiqueta WHERE id = 1 FOR UPDATE`;
      const next = row.ultimo_numero + 1;
      // POR QUÉ: las crea otra conexión, que no toca el correlativo bloqueado.
      for (const n of [next, next + 1]) await f.asset(toAssetTag(n));
      return { allocated: await allocateAssetTag(tx), expected: next + 2 };
    });
    expect(tag.allocated).toBe(toAssetTag(tag.expected));
  });
});
