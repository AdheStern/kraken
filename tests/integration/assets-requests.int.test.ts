// tests/integration/assets-requests.int.test.ts
// Solicitudes de activos (AGENTS.md §2.12): la persona pide, el gerente de su área aprueba (nunca para sí), TI la
// atiende entregando un equipo en la misma transacción, y quien la pidió la retira mientras está pendiente.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createAssetRequest } from "@/server/assets/requests/create-asset-request";
import { decideAssetRequest } from "@/server/assets/requests/decide-asset-request";
import {
  fulfillAssetRequest,
  withdrawAssetRequest,
} from "@/server/assets/requests/fulfill-asset-request";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();
const now = new Date("2026-12-03T15:00:00Z");

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const area = await db.area.create({ data: { code: code(), name: "Redes" } });
  const laptop = await db.assetCategory.create({
    data: { name: `Laptop ${code()}` },
  });
  const asset = await db.asset.create({
    data: {
      tag: `DIMA-${code()}`,
      categoryId: laptop.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
    },
  });
  const ana = await createUserWithRoles(db, "Ana", [
    { code: "INGENIERO", areaId: area.id },
  ]);
  const boss = await createUserWithRoles(db, "Gerente", [
    { code: "GERENTE_AREA", areaId: area.id },
  ]);
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { laptop, asset, ana, boss, ti };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

const ask = (f: Fixture) =>
  db.$transaction((tx) =>
    createAssetRequest(tx, f.ana, {
      kind: "NUEVO",
      beneficiaryId: f.ana.id,
      categoryId: f.laptop.id,
      assetId: null,
      reason: "Ingreso al área de redes",
    }),
  );

describe("solicitudes de activos", () => {
  it("se pide, el gerente aprueba y TI la atiende entregando el equipo", async () => {
    const f = await fixture();
    const { id } = await ask(f);
    expect(
      await db.inboxItem.count({
        where: { userId: f.boss.id, eventType: "ACTIVO_SOLICITUD" },
      }),
    ).toBe(1);
    await db.$transaction((tx) =>
      decideAssetRequest(
        tx,
        f.boss,
        { requestId: id, approve: true, comment: null },
        now,
      ),
    );
    expect(
      await db.inboxItem.count({
        where: { userId: f.ti.id, eventType: "ACTIVO_SOLICITUD" },
      }),
    ).toBe(1);
    const { operationId } = await db.$transaction((tx) =>
      fulfillAssetRequest(
        tx,
        f.ti.id,
        { requestId: id, assetId: f.asset.id, warehouseId: null },
        now,
      ),
    );
    const request = await db.assetRequest.findUniqueOrThrow({ where: { id } });
    expect(request).toMatchObject({ status: "ATENDIDA", operationId });
    const asset = await db.asset.findUniqueOrThrow({
      where: { id: f.asset.id },
    });
    expect(asset).toMatchObject({ status: "ASIGNADO", custodianId: f.ana.id });
  });

  it("nadie decide su propia solicitud, el rechazo lleva motivo y lo pendiente se retira", async () => {
    const f = await fixture();
    const { id } = await ask(f);
    await expect(
      db.$transaction((tx) =>
        decideAssetRequest(
          tx,
          f.ana,
          { requestId: id, approve: true, comment: null },
          now,
        ),
      ),
    ).rejects.toThrow(/No te corresponde/);
    await expect(
      db.$transaction((tx) =>
        decideAssetRequest(
          tx,
          f.boss,
          { requestId: id, approve: false, comment: null },
          now,
        ),
      ),
    ).rejects.toThrow(/motivo del rechazo/);
    await expect(
      db.$transaction((tx) =>
        fulfillAssetRequest(
          tx,
          f.ti.id,
          { requestId: id, assetId: f.asset.id, warehouseId: null },
          now,
        ),
      ),
    ).rejects.toThrow(/no está aprobada/);
    await db.$transaction((tx) => withdrawAssetRequest(tx, f.ana.id, id));
    expect(
      (await db.assetRequest.findUniqueOrThrow({ where: { id } })).status,
    ).toBe("RETIRADA");
  });

  it("una persona sin gerencia no pide para otra", async () => {
    const f = await fixture();
    await expect(
      db.$transaction((tx) =>
        createAssetRequest(tx, f.ti, {
          kind: "NUEVO",
          beneficiaryId: f.ana.id,
          categoryId: f.laptop.id,
          assetId: null,
          reason: "Para Ana",
        }),
      ),
    ).rejects.toThrow(/para ti o para alguien de tu área/);
  });
});
