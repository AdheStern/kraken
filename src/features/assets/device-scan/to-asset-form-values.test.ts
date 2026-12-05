// src/features/assets/device-scan/to-asset-form-values.test.ts
// Del texto del script de registro al formulario de alta: formato, ranuras y marcas que faltan (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { toDeviceDraft } from "@/domain/assets/device-scan/to-device-draft";
import { parseDeviceScan } from "../schemas/device-scan-schema";
import type { AssetFormOptions } from "../types";
import { toAssetFormValues } from "./to-asset-form-values";

const slot = (typeCode: string, maxCount: number, hasCapacity = false) => ({
  componentTypeId: `t-${typeCode}`,
  typeCode,
  typeName: typeCode,
  hasCapacity,
  maxCount,
});

const OPTIONS: AssetFormOptions = {
  categories: [
    {
      id: "cat-laptop",
      label: "Laptop",
      hasItProfile: true,
      hasCapacity: false,
      slots: [
        slot("CPU", 1),
        slot("RAM", 2, true),
        slot("DISCO", 2, true),
        slot("BATERIA", 1),
        slot("CARGADOR", 1),
      ],
    },
  ],
  cities: [{ id: "lp", label: "La Paz" }],
  brands: [
    { id: "b-lenovo", label: "Lenovo" },
    { id: "b-intel", label: "Intel" },
    { id: "b-samsung", label: "Samsung" },
  ],
};

const SCAN = JSON.stringify({
  k: "kraken-equipo",
  v: 1,
  pc: {
    mf: "LENOVO",
    md: "ThinkPad T14 Gen 2",
    sn: "PF3ABC12",
    ch: [10],
    hn: "LPZ-NB-1",
    os: "Microsoft Windows 11 Pro",
    osv: "10.0.22631",
    dom: null,
    bl: false,
    av: null,
  },
  cpu: [{ md: "11th Gen Intel(R) Core(TM) i7-1165G7" }],
  ram: [
    { mf: "Samsung", pn: "M471A1K43DB1", sn: "A1", b: 2 ** 33 },
    { mf: "Samsung", pn: "M471A1K43DB1", sn: "A2", b: 2 ** 33 },
    { mf: "Samsung", pn: "M471A1K43DB1", sn: "A3", b: 2 ** 33 },
  ],
  dsk: [{ mf: null, md: "KBG40ZNV512G KIOXIA", sn: "X9", b: 512e9 }],
  bat: [{ mf: "SMP", md: "5B10W51829", sn: null }],
});

describe("parseDeviceScan", () => {
  it("acepta el texto del script y rechaza otros códigos con qué hacer", () => {
    expect(parseDeviceScan(SCAN).ok).toBe(true);
    expect(parseDeviceScan("DIMA-00012")).toMatchObject({
      ok: false,
      message: expect.stringContaining("no es del script"),
    });
    expect(parseDeviceScan('{"k":"kraken-equipo","v":9}')).toMatchObject({
      ok: false,
      message: expect.stringContaining("otra versión"),
    });
  });
});

describe("toAssetFormValues", () => {
  const parsed = parseDeviceScan(SCAN);
  if (!parsed.ok) throw new Error(parsed.message);
  const { values, missingBrands, notes } = toAssetFormValues(
    toDeviceDraft(parsed.scan),
    OPTIONS,
    "lp",
  );

  it("llena el equipo, su ficha y sus piezas por ranura, con una fila vacía para el cargador", () => {
    expect(values).toMatchObject({
      categoryId: "cat-laptop",
      cityId: "lp",
      brandId: "b-lenovo",
      serial: "PF3ABC12",
    });
    expect(values.itProfile).toMatchObject({
      operatingSystem: "Windows 11 Pro",
      isDomainJoined: false,
      isDiskEncrypted: false,
    });
    expect(
      values.components?.map((c) => [
        c.componentTypeId,
        c.brandId,
        c.capacityGb,
      ]),
    ).toEqual([
      ["t-CPU", "b-intel", null],
      ["t-RAM", "b-samsung", 8],
      ["t-RAM", "b-samsung", 8],
      ["t-DISCO", null, 512],
      ["t-BATERIA", null, null],
      ["t-CARGADOR", null, null],
    ]);
  });

  it("avisa lo que no cabe y marca las marcas que no están en el catálogo", () => {
    expect(notes).toEqual([expect.stringContaining("3 piezas de RAM")]);
    expect(missingBrands).toEqual({
      "components.3.brandId": "Kioxia",
      "components.4.brandId": "SMP",
    });
  });
});
