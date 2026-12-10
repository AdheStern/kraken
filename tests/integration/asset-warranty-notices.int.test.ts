// tests/integration/asset-warranty-notices.int.test.ts
// Job assets.warranty-notify con reloj fijo (AGENTS.md §2.12, decisión 2026-12-10): un aviso por persona de TI con los
// activos que cruzan un umbral, sin repetir, sin los dados de baja, y de nuevo si la garantía se extiende.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { notifyWarranties } from "@/server/assets/notify-warranties";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());
// Jueves 10/12/2026, 07:15 en La Paz.
const TODAY = new Date("2026-12-10T11:15:00Z");
const at = (date: Date) => ({ now: () => date });
const code = () => randomUUID().slice(0, 8).toUpperCase();

async function asset(
  warrantyUntil: string,
  status: "EN_ALMACEN" | "BAJA" = "EN_ALMACEN",
) {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: {
      code: code(),
      name: `Almacén ${code()}`,
      kind: "GENERAL",
      cityId: city.id,
    },
  });
  const category = await db.assetCategory.create({
    data: { name: `Laptop ${code()}` },
  });
  return db.asset.create({
    data: {
      tag: `DIMA-${code()}`,
      categoryId: category.id,
      model: "Latitude 5420",
      status,
      warehouseId: warehouse.id,
      purchaseCostUsd: "1234.56",
      warrantyUntil: new Date(warrantyUntil),
    },
  });
}

const notices = (userId: string) =>
  db.inboxItem.findMany({
    where: { userId, eventType: "ACTIVO_GARANTIA" },
    orderBy: { createdAt: "asc" },
  });

describe("notifyWarranties", () => {
  it("avisa una vez por persona de TI con los activos que cruzan un umbral, sin el costo ni los de baja", async () => {
    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const soon = await asset("2027-02-08");
    const sooner = await asset("2026-12-20");
    const disposed = await asset("2026-12-20", "BAJA");
    const later = await asset("2027-03-01");
    await notifyWarranties(db, at(TODAY));
    const [notice, ...others] = await notices(ti.id);
    expect(others).toHaveLength(0);
    expect(notice.body).toContain(`${soon.tag} Latitude 5420`);
    expect(notice.body).toContain("hasta 08/02/2027, en 60 días");
    expect(notice.body).toContain(sooner.tag);
    expect(notice.body).not.toContain(disposed.tag);
    expect(notice.body).not.toContain(later.tag);
    expect(notice.body).not.toContain("1234");
    await notifyWarranties(db, at(new Date("2026-12-11T11:15:00Z")));
    expect(await notices(ti.id)).toHaveLength(1);
  });

  it("vuelve a avisar si la garantía se extiende a una fecha nueva", async () => {
    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const a = await asset("2026-12-15");
    await notifyWarranties(db, at(TODAY));
    await db.asset.update({
      where: { id: a.id },
      data: { warrantyUntil: new Date("2027-02-08") },
    });
    await notifyWarranties(db, at(TODAY));
    const bodies = (await notices(ti.id)).map((n) => n.body ?? "");
    expect(bodies.filter((b) => b.includes(a.tag))).toHaveLength(2);
    expect(bodies.at(-1)).toContain("hasta 08/02/2027");
  });
});
