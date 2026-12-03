// tests/integration/assets-transfers-disposals.int.test.ts
// Traspasos entre almacenes de activos y bajas (AGENTS.md §2.12, regla 6): el envío pasa todo a TRANSITO y la
// recepción al destino, cada paso con su movimiento; la baja la aprueba solo Administración, nunca quien la pidió.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  decideAssetDisposal,
  requestAssetDisposal,
} from "@/server/assets/disposals/asset-disposals";
import { receiveAssetTransfer } from "@/server/assets/transfers/receive-asset-transfer";
import { sendAssetTransfer } from "@/server/assets/transfers/send-asset-transfer";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();
const now = new Date("2026-12-03T16:00:00Z");

async function fixture() {
  const [lpCity, scCity] = [await createCity(db), await createCity(db)];
  const warehouse = (cityId: string) =>
    db.assetWarehouse.create({
      data: {
        code: code(),
        name: `Activos ${code()}`,
        kind: "GENERAL",
        cityId,
      },
    });
  const [lp, sc] = [await warehouse(lpCity.id), await warehouse(scCity.id)];
  const transit =
    (await db.assetWarehouse.findFirst({ where: { kind: "TRANSITO" } })) ??
    (await db.assetWarehouse.create({
      data: { code: code(), name: "Tránsito", kind: "TRANSITO" },
    }));
  const ram = await db.componentType.create({
    data: { code: `RAM${code()}`, name: "RAM", hasCapacity: true },
  });
  const laptop = await db.assetCategory.create({
    data: { name: `Laptop ${code()}` },
  });
  const asset = await db.asset.create({
    data: {
      tag: `DIMA-${code()}`,
      categoryId: laptop.id,
      status: "EN_ALMACEN",
      warehouseId: lp.id,
    },
  });
  const piece = await db.assetComponent.create({
    data: {
      componentTypeId: ram.id,
      capacityGb: 8,
      status: "SUELTO",
      warehouseId: lp.id,
    },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const admin = await createUserWithRoles(db, "Adm", [
    { code: "ADMINISTRACION" },
  ]);
  return { lp, sc, transit, asset, piece, ti, admin };
}

describe("traspasos de activos", () => {
  it("envía a TRANSITO y recibe en el destino con un movimiento por cosa y paso", async () => {
    const f = await fixture();
    const { id } = await db.$transaction((tx) =>
      sendAssetTransfer(tx, f.ti.id, {
        originId: f.lp.id,
        destinationId: f.sc.id,
        assetIds: [f.asset.id],
        componentIds: [f.piece.id],
        notes: null,
      }),
    );
    expect(
      await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } }),
    ).toMatchObject({
      status: "EN_TRANSITO",
      warehouseId: f.transit.id,
    });
    await db.$transaction((tx) => receiveAssetTransfer(tx, f.ti.id, id, now));
    expect(
      await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } }),
    ).toMatchObject({
      status: "EN_ALMACEN",
      warehouseId: f.sc.id,
    });
    expect(
      await db.assetComponent.findUniqueOrThrow({ where: { id: f.piece.id } }),
    ).toMatchObject({
      status: "SUELTO",
      warehouseId: f.sc.id,
    });
    const kinds = await db.assetMovement.findMany({
      where: { assetId: f.asset.id },
      select: { kind: true },
    });
    expect(kinds.map((k) => k.kind).sort()).toEqual([
      "TRASPASO_ENVIO",
      "TRASPASO_RECEPCION",
    ]);
    await expect(
      db.$transaction((tx) => receiveAssetTransfer(tx, f.ti.id, id, now)),
    ).rejects.toThrow(/ya se recibió/);
  });

  it("no envía lo que no está en el origen", async () => {
    const f = await fixture();
    await expect(
      db.$transaction((tx) =>
        sendAssetTransfer(tx, f.ti.id, {
          originId: f.sc.id,
          destinationId: f.lp.id,
          assetIds: [f.asset.id],
          componentIds: [],
          notes: null,
        }),
      ),
    ).rejects.toThrow(/ya no está en el almacén de origen/);
  });
});

describe("bajas de activos", () => {
  it("TI la pide, Administración la aprueba y el equipo queda de baja con su movimiento", async () => {
    const f = await fixture();
    const { id } = await db.$transaction((tx) =>
      requestAssetDisposal(tx, f.ti.id, {
        assetId: f.asset.id,
        reason: "Placa quemada",
      }),
    );
    await expect(
      db.$transaction((tx) =>
        requestAssetDisposal(tx, f.ti.id, {
          assetId: f.asset.id,
          reason: "Otra vez",
        }),
      ),
    ).rejects.toThrow(/baja pendiente/);
    await expect(
      db.$transaction((tx) =>
        decideAssetDisposal(
          tx,
          f.ti,
          { disposalId: id, approve: true, comment: null },
          now,
        ),
      ),
    ).rejects.toThrow(/Administración/);
    await db.$transaction((tx) =>
      decideAssetDisposal(
        tx,
        f.admin,
        { disposalId: id, approve: true, comment: null },
        now,
      ),
    );
    expect(
      (await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).status,
    ).toBe("BAJA");
    expect(
      await db.assetMovement.count({
        where: { assetId: f.asset.id, kind: "BAJA" },
      }),
    ).toBe(1);
  });
});
