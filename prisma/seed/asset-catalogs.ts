// prisma/seed/asset-catalogs.ts
// Catálogos base del inventario de activos (AGENTS.md §2.12): almacén general por ciudad y TRANSITO, tipos de
// componente y categorías con sus ranuras. Idempotente: solo crea lo que falta, nunca toca lo que el administrador cambió.
import type { AssetTracking } from "@/generated/prisma/enums";
import type { Tx } from "@/server/db";

const WAREHOUSES = [
  { code: "ACT-LP", name: "Activos La Paz", kind: "GENERAL", cityCode: "LP" },
  {
    code: "ACT-SC",
    name: "Activos Santa Cruz",
    kind: "GENERAL",
    cityCode: "SC",
  },
  {
    code: "ACT-CB",
    name: "Activos Cochabamba",
    kind: "GENERAL",
    cityCode: "CB",
  },
  {
    code: "ACT-TRANSITO",
    name: "Activos en tránsito",
    kind: "TRANSITO",
    cityCode: null,
  },
] as const;

const COMPONENT_TYPES = [
  { code: "CPU", name: "Procesador", hasCapacity: false },
  { code: "RAM", name: "Memoria RAM", hasCapacity: true },
  { code: "DISCO", name: "Disco", hasCapacity: true },
  { code: "GPU", name: "Tarjeta de video", hasCapacity: false },
  { code: "BATERIA", name: "Batería", hasCapacity: false },
  { code: "CARGADOR", name: "Cargador", hasCapacity: false },
] as const;

type CategorySeed = {
  name: string;
  tracking: AssetTracking;
  hasItProfile: boolean;
  hasCapacity?: boolean;
  slots: Record<string, number>;
};

// REGLA: la ranura es el máximo de piezas del tipo de equipo, no lo de cada modelo (decisión 2026-12-03); TI las
// ajusta en el catálogo.
const CATEGORIES: readonly CategorySeed[] = [
  {
    name: "Laptop",
    tracking: "UNIDAD",
    hasItProfile: true,
    slots: { CPU: 1, RAM: 2, DISCO: 2, BATERIA: 1, CARGADOR: 1 },
  },
  {
    name: "Desktop",
    tracking: "UNIDAD",
    hasItProfile: true,
    slots: { CPU: 1, RAM: 4, DISCO: 4, GPU: 1 },
  },
  { name: "Monitor", tracking: "UNIDAD", hasItProfile: false, slots: {} },
  { name: "Teléfono", tracking: "UNIDAD", hasItProfile: true, slots: {} },
  { name: "Docking", tracking: "UNIDAD", hasItProfile: false, slots: {} },
  { name: "Cable", tracking: "CANTIDAD", hasItProfile: false, slots: {} },
  // POR QUÉ: memoria USB y disco externo guardan datos de la empresa; van por unidad (decisión 2026-12-04).
  {
    name: "Memoria USB",
    tracking: "UNIDAD",
    hasItProfile: false,
    hasCapacity: true,
    slots: {},
  },
  {
    name: "Disco externo",
    tracking: "UNIDAD",
    hasItProfile: false,
    hasCapacity: true,
    slots: {},
  },
  { name: "Cable HDMI", tracking: "CANTIDAD", hasItProfile: false, slots: {} },
  { name: "Cable USB", tracking: "CANTIDAD", hasItProfile: false, slots: {} },
  {
    name: "Cable de red",
    tracking: "CANTIDAD",
    hasItProfile: false,
    slots: {},
  },
  {
    name: "Fuente de poder",
    tracking: "CANTIDAD",
    hasItProfile: false,
    slots: {},
  },
  { name: "Mouse", tracking: "CANTIDAD", hasItProfile: false, slots: {} },
  { name: "Teclado", tracking: "CANTIDAD", hasItProfile: false, slots: {} },
  // POR QUÉ: el celular guarda datos de la empresa y Intune lo administra; va por unidad, con etiqueta, IMEI como
  // serial y ficha de TI (decisión 2026-12-07). Los audífonos llevan serial: por unidad (decisión 2026-12-28).
  { name: "Celular", tracking: "UNIDAD", hasItProfile: true, slots: {} },
  { name: "Audífonos", tracking: "UNIDAD", hasItProfile: false, slots: {} },
];

export async function seedAssetCatalogs(tx: Tx): Promise<number> {
  let created = await seedAssetWarehouses(tx);
  const typeIds = new Map<string, string>();
  for (const type of COMPONENT_TYPES) {
    const found = await tx.componentType.findUnique({
      where: { code: type.code },
    });
    if (found) typeIds.set(type.code, found.id);
    else {
      const row = await tx.componentType.create({ data: type });
      typeIds.set(type.code, row.id);
      created++;
    }
  }
  for (const { slots, ...category } of CATEGORIES) {
    const where = {
      name: { equals: category.name, mode: "insensitive" as const },
    };
    if (await tx.assetCategory.findFirst({ where })) continue;
    await tx.assetCategory.create({
      data: {
        ...category,
        slots: {
          create: Object.entries(slots).flatMap(([code, maxCount]) => {
            const componentTypeId = typeIds.get(code);
            return componentTypeId ? [{ componentTypeId, maxCount }] : [];
          }),
        },
      },
    });
    created++;
  }
  return created;
}

// TRAMPA: el administrador puede haber creado el almacén de una ciudad con otro código; se respeta el suyo.
async function seedAssetWarehouses(tx: Tx): Promise<number> {
  let created = 0;
  for (const { cityCode, ...warehouse } of WAREHOUSES) {
    if (await tx.assetWarehouse.findUnique({ where: { code: warehouse.code } }))
      continue;
    const city = cityCode
      ? await tx.city.findUnique({ where: { code: cityCode } })
      : null;
    const taken = await tx.assetWarehouse.findFirst({
      where: city
        ? { kind: "GENERAL", cityId: city.id, isActive: true }
        : { kind: warehouse.kind },
    });
    if (taken || (cityCode && !city)) continue;
    await tx.assetWarehouse.create({
      data: { ...warehouse, cityId: city?.id },
    });
    created++;
  }
  return created;
}
