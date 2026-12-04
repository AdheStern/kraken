// tests/integration/assets-import.int.test.ts
// Carga inicial de equipos (AGENTS.md §2.12): cada fila pasa por el alta y, con correo, por la entrega; una fila
// con un tipo, una marca o una persona que no existen vuelve con su error sin deshacer las demás.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { parseAssetImportRows } from "@/domain/assets/parse-asset-import-rows";
import { importAssetRows } from "@/server/assets/import-asset-rows";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: <T>(work: (tx: typeof prisma) => Promise<T>) =>
      prisma.$transaction((tx) => work(tx as typeof prisma)),
  };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

describe("importAssetRows", () => {
  it("carga, entrega con correo y devuelve el error de cada fila mala", async () => {
    const city = await createCity(db);
    await db.assetWarehouse.create({
      data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
    });
    for (const [typeCode, name] of [
      ["CPU", "Procesador"],
      ["RAM", "Memoria RAM"],
      ["DISCO", "Disco"],
    ])
      await db.componentType.upsert({
        where: { code: typeCode },
        create: { code: typeCode, name, hasCapacity: typeCode !== "CPU" },
        update: {},
      });
    const types = await db.componentType.findMany({
      where: { code: { in: ["CPU", "RAM", "DISCO"] } },
    });
    const category = await db.assetCategory.create({
      data: {
        name: `Notebook ${code()}`,
        hasItProfile: true,
        slots: {
          create: types.map((t) => ({ componentTypeId: t.id, maxCount: 2 })),
        },
      },
    });
    const dell = await db.technology.upsert({
      where: { name: "Dell" },
      create: { name: "Dell" },
      update: { isActive: true },
    });
    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
    const text = [
      `${category.name}\t${city.code}\tdell\t5440\tS1\tLP-ANA\tWindows 11\tsí\ti5\t8+8\t512\t${ana.email}`,
      `Pizarra\t${city.code}`,
      `${category.name}\t${city.code}\t\t\t\t\t\t\t\t\t\tnadie@dima.test`,
      `${category.name}\t${city.code}\tMarca${code()}`,
    ].join("\n");
    const { rows, issues } = parseAssetImportRows(text);
    expect(issues).toEqual([]);

    const results = await importAssetRows(ti.id, rows);

    expect(results[0].tag).toMatch(/^DIMA-\d{5}$/);
    expect(results[1].error).toMatch(/No existe el tipo de equipo/);
    expect(results[2].error).toMatch(/No hay nadie con el correo/);
    expect(results[3].error).toMatch(/no está en el catálogo de tecnologías/);
    const asset = await db.asset.findUniqueOrThrow({
      where: { tag: results[0].tag },
      include: { components: true },
    });
    expect(asset).toMatchObject({
      status: "ASIGNADO",
      custodianId: ana.id,
      brandId: dell.id,
      isDomainJoined: true,
    });
    expect(asset.components).toHaveLength(4);
    expect(await db.asset.count({ where: { categoryId: category.id } })).toBe(
      1,
    );
  });
});
