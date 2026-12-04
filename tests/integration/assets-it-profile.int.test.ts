// tests/integration/assets-it-profile.int.test.ts
// Cambio de la ficha de TI (AGENTS.md §2.12): un movimiento CAMBIO_FICHA con solo lo que cambió, antes y después;
// sin cambios no se registra nada, una categoría sin ficha no la admite y lo que trae Intune no se cambia a mano.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  type ItProfileData,
  updateAssetItProfile,
} from "@/server/assets/update-asset-it-profile";
import { updateAssetPurchase } from "@/server/assets/update-asset-purchase";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

const BLANK: ItProfileData = {
  hostname: null,
  operatingSystem: null,
  osVersion: null,
  isDomainJoined: null,
  domain: null,
  isDiskEncrypted: null,
  antivirus: null,
  notes: null,
};

async function fixture(hasItProfile: boolean) {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Equipo ${code()}`, hasItProfile },
  });
  const asset = await db.asset.create({
    data: {
      tag: `ACT-${code()}`,
      categoryId: category.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
      operatingSystem: "Windows 10",
      isDomainJoined: false,
    },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { asset, tiId: ti.id };
}

describe("updateAssetItProfile", () => {
  it("registra solo lo que cambió, con el antes y el después", async () => {
    const f = await fixture(true);
    const next = {
      ...BLANK,
      operatingSystem: "Windows 11",
      isDomainJoined: true,
    };
    const result = await db.$transaction((tx) =>
      updateAssetItProfile(tx, f.tiId, f.asset.id, next),
    );
    expect(result.changed).toBe(2);
    const move = await db.assetMovement.findFirstOrThrow({
      where: { assetId: f.asset.id, kind: "CAMBIO_FICHA" },
    });
    expect(move.profileBefore).toEqual({
      operatingSystem: "Windows 10",
      isDomainJoined: false,
    });
    expect(move.profileAfter).toEqual({
      operatingSystem: "Windows 11",
      isDomainJoined: true,
    });
    const again = await db.$transaction((tx) =>
      updateAssetItProfile(tx, f.tiId, f.asset.id, next),
    );
    expect(again.changed).toBe(0);
    expect(
      await db.assetMovement.count({
        where: { assetId: f.asset.id, kind: "CAMBIO_FICHA" },
      }),
    ).toBe(1);
  });

  it("rechaza cambiar a mano lo que trae Intune y acepta el resto", async () => {
    const f = await fixture(true);
    await db.asset.update({
      where: { id: f.asset.id },
      data: { profileSource: "INTUNE", isDiskEncrypted: true },
    });
    const current = {
      ...BLANK,
      operatingSystem: "Windows 10",
      isDomainJoined: false,
      isDiskEncrypted: true,
    };
    await expect(
      db.$transaction((tx) =>
        updateAssetItProfile(tx, f.tiId, f.asset.id, {
          ...current,
          isDiskEncrypted: false,
        }),
      ),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringMatching(/viene de Intune/),
    });
    const result = await db.$transaction((tx) =>
      updateAssetItProfile(tx, f.tiId, f.asset.id, {
        ...current,
        notes: "Teclado con una tecla floja",
      }),
    );
    expect(result.changed).toBe(1);
    await expect(
      db.$transaction((tx) =>
        updateAssetItProfile(tx, f.tiId, f.asset.id, {
          ...current,
          notes: "Teclado con una tecla floja",
          antivirus: "Otro",
        }),
      ),
    ).rejects.toThrow(/cifrado y antivirus/);
  });

  it("una categoría sin ficha de TI no la admite", async () => {
    const f = await fixture(false);
    await expect(
      db.$transaction((tx) =>
        updateAssetItProfile(tx, f.tiId, f.asset.id, BLANK),
      ),
    ).rejects.toThrow(/no lleva ficha de TI/);
  });
});

describe("updateAssetPurchase", () => {
  it("guarda fecha, costo exacto y garantía", async () => {
    const f = await fixture(true);
    await db.$transaction((tx) =>
      updateAssetPurchase(tx, f.tiId, {
        assetId: f.asset.id,
        purchasedOn: "2026-03-02",
        purchaseCostUsd: "1250.10",
        warrantyUntil: "2029-03-02",
      }),
    );
    const saved = await db.asset.findUniqueOrThrow({
      where: { id: f.asset.id },
    });
    expect(saved.purchaseCostUsd?.toFixed(2)).toBe("1250.10");
    expect(saved.warrantyUntil?.toISOString().slice(0, 10)).toBe("2029-03-02");
  });
});
