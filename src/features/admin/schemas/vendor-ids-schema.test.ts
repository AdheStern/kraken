// src/features/admin/schemas/vendor-ids-schema.test.ts
// IDs de cliente por fabricante (decisión 2026-11-30): filas vacías, límite, repetidos y lectura tolerante de la base.
import { describe, expect, it } from "vitest";
import {
  MAX_VENDOR_IDS,
  parseStoredVendorIds,
  vendorIdsSchema,
} from "./vendor-ids-schema";

const CISCO = "0190a1b2-0000-7000-8000-000000000001";
const MICROSOFT = "0190a1b2-0000-7000-8000-000000000002";

describe("vendorIdsSchema", () => {
  it("recorta, vacía la etiqueta en blanco y descarta las filas sin ID", () => {
    const parsed = vendorIdsSchema.parse([
      { technologyId: CISCO, label: "  ", value: "  SA-123  " },
      { technologyId: MICROSOFT, label: "Tenant", value: "   " },
    ]);
    expect(parsed).toEqual([
      { technologyId: CISCO, label: null, value: "SA-123" },
    ]);
  });

  it("admite varios IDs de la misma tecnología con distinta etiqueta", () => {
    const rows = [
      { technologyId: MICROSOFT, label: "Tenant", value: "contoso" },
      { technologyId: MICROSOFT, label: "Partner ID", value: "123456" },
    ];
    expect(vendorIdsSchema.safeParse(rows).success).toBe(true);
  });

  it("rechaza el mismo ID repetido en la misma tecnología y etiqueta", () => {
    const rows = [
      { technologyId: CISCO, label: "SA", value: "abc" },
      { technologyId: CISCO, label: "sa", value: "ABC" },
    ];
    expect(vendorIdsSchema.safeParse(rows).success).toBe(false);
  });

  it(`rechaza más de ${MAX_VENDOR_IDS} IDs`, () => {
    const rows = Array.from({ length: MAX_VENDOR_IDS + 1 }, (_, i) => ({
      technologyId: CISCO,
      label: null,
      value: `id-${i}`,
    }));
    expect(vendorIdsSchema.safeParse(rows).success).toBe(false);
  });

  it("acepta un ID sin tecnología (tenant migrado sin MICROSOFT)", () => {
    const rows = [{ technologyId: null, label: "Tenant", value: "contoso" }];
    expect(vendorIdsSchema.parse(rows)).toEqual(rows);
  });
});

describe("parseStoredVendorIds", () => {
  it("devuelve una lista vacía si el JSON de la base no cumple", () => {
    expect(parseStoredVendorIds({ tenant: "x" })).toEqual([]);
    expect(parseStoredVendorIds(null)).toEqual([]);
  });
});
