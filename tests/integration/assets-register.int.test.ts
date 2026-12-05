// tests/integration/assets-register.int.test.ts
// Alta de un activo (AGENTS.md §2.12): etiqueta DIMA-nnnnn correlativa, almacén general de su ciudad, piezas
// instaladas dentro de las ranuras, ficha de TI y capacidad solo si la categoría las lleva y una operación ALTA.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { type NewAsset, registerAsset } from "@/server/assets/register-asset";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const ram = await db.componentType.create({
    data: { code: `RAM${code()}`, name: "RAM", hasCapacity: true },
  });
  const laptop = await db.assetCategory.create({
    data: {
      name: `Laptop ${code()}`,
      hasItProfile: true,
      slots: { create: [{ componentTypeId: ram.id, maxCount: 2 }] },
    },
  });
  const monitor = await db.assetCategory.create({
    data: { name: `Monitor ${code()}` },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const brand = (name: string) =>
    db.technology.upsert({ where: { name }, create: { name }, update: {} });
  const [dell, kingston] = [await brand("Dell"), await brand("Kingston")];
  return { city, ram, laptop, monitor, dell, kingston, actorId: ti.id };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

const asset = (f: Fixture, over: Partial<NewAsset> = {}): NewAsset => ({
  categoryId: f.laptop.id,
  cityId: f.city.id,
  brandId: f.dell.id,
  model: "Latitude 5440",
  serial: code(),
  purchasedOn: "2026-03-02",
  warrantyUntil: null,
  components: [],
  ...over,
});

const ramPiece = (f: Fixture, capacityGb: number) => ({
  componentTypeId: f.ram.id,
  brandId: f.kingston.id,
  model: null,
  capacityGb,
  serial: code(),
});

const register = (f: Fixture, data: NewAsset) =>
  db.$transaction((tx) => registerAsset(tx, f.actorId, data));

describe("registerAsset", () => {
  it("rechaza un serial que ya tiene otro equipo, sin importar mayúsculas", async () => {
    const f = await fixture();
    const serial = `SN-${code()}`;
    const first = await register(f, asset(f, { serial }));
    await expect(
      register(f, asset(f, { serial: ` ${serial.toLowerCase()} ` })),
    ).rejects.toThrow(`ya está registrado como ${first.tag}`);
  });

  it("numera en orden y deja el equipo con sus piezas en el almacén general", async () => {
    const f = await fixture();
    const first = await register(
      f,
      asset(f, { components: [ramPiece(f, 8), ramPiece(f, 8)] }),
    );
    const second = await register(f, asset(f));
    expect(first.tag).toMatch(/^DIMA-\d{5}$/);
    expect(Number(second.tag.slice(5))).toBe(Number(first.tag.slice(5)) + 1);

    const saved = await db.asset.findUniqueOrThrow({
      where: { id: first.id },
      include: { components: true, warehouse: true },
    });
    expect(saved.status).toBe("EN_ALMACEN");
    expect(saved.warehouse?.cityId).toBe(f.city.id);
    expect(saved.components.map((c) => c.status)).toEqual([
      "INSTALADO",
      "INSTALADO",
    ]);

    const moves = await db.assetMovement.findMany({
      where: { operation: { movements: { some: { assetId: first.id } } } },
    });
    expect(moves.map((m) => m.kind)).toEqual(["ALTA", "ALTA", "ALTA"]);
  });

  it("rechaza más piezas que ranuras y no deja nada a medias", async () => {
    const f = await fixture();
    const pieces = [ramPiece(f, 8), ramPiece(f, 8), ramPiece(f, 8)];
    await expect(register(f, asset(f, { components: pieces }))).rejects.toThrow(
      /ranura RAM excedida \(3 de 2\)/,
    );
    expect(await db.asset.count({ where: { categoryId: f.laptop.id } })).toBe(
      0,
    );
  });

  it("un monitor no admite piezas ni guarda ficha de TI", async () => {
    const f = await fixture();
    await expect(
      register(
        f,
        asset(f, { categoryId: f.monitor.id, components: [ramPiece(f, 8)] }),
      ),
    ).rejects.toThrow(/no admite RAM/);
    const itProfile = {
      hostname: "LP-ANA",
      operatingSystem: "Windows 11",
      osVersion: null,
      isDomainJoined: true,
      domain: null,
      isDiskEncrypted: null,
      antivirus: null,
      notes: null,
    };
    const { id } = await register(
      f,
      asset(f, { categoryId: f.monitor.id, itProfile }),
    );
    const monitor = await db.asset.findUniqueOrThrow({ where: { id } });
    expect(monitor.hostname).toBeNull();
  });

  it("guarda la capacidad solo si el tipo de equipo la lleva", async () => {
    const f = await fixture();
    const usb = await db.assetCategory.create({
      data: { name: `Memoria USB ${code()}`, hasCapacity: true },
    });
    const withIt = await register(
      f,
      asset(f, { categoryId: usb.id, capacityGb: 64 }),
    );
    const without = await register(
      f,
      asset(f, { categoryId: f.monitor.id, capacityGb: 64 }),
    );
    const saved = await db.asset.findMany({
      where: { id: { in: [withIt.id, without.id] } },
      orderBy: { tag: "asc" },
    });
    expect(saved.map((a) => a.capacityGb)).toEqual([64, null]);
  });

  it("la marca sale del catálogo de tecnologías y debe estar activa", async () => {
    const f = await fixture();
    const { id } = await register(f, asset(f));
    const saved = await db.asset.findUniqueOrThrow({
      where: { id },
      include: { brand: true },
    });
    expect(saved.brand?.name).toBe("Dell");
    const retired = await db.technology.create({
      data: { name: `Marca ${code()}`, isActive: false },
    });
    await expect(
      register(f, asset(f, { brandId: retired.id })),
    ).rejects.toThrow(/catálogo de tecnologías/);
  });

  it("exige un almacén general activo en la ciudad", async () => {
    const f = await fixture();
    const other = await createCity(db);
    await expect(register(f, asset(f, { cityId: other.id }))).rejects.toThrow(
      /almacén general/,
    );
  });
});
