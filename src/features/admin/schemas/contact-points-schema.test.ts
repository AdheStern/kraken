// src/features/admin/schemas/contact-points-schema.test.ts
// Listas de correos y teléfonos (decisión 2026-12-01): una sola principal, filas vacías fuera, repetidos, etiqueta
// libre solo con «Otro» y lectura tolerante de la base.
import { describe, expect, it } from "vitest";
import {
  contactPointsSchema,
  MAX_CONTACT_POINTS,
  parseStoredContactPoints,
  primaryValue,
} from "./contact-points-schema";

const phones = contactPointsSchema("PHONE");
const emails = contactPointsSchema("EMAIL");

describe("contactPointsSchema", () => {
  it("descarta las filas vacías y deja una sola principal", () => {
    const parsed = phones.parse([
      { value: "  ", isPrimary: true },
      { value: "+591 7123 4567", type: "MOVIL" },
      { value: "+591 2 244 0011", type: "OFICINA", isPrimary: true },
      { value: "+591 3 333 4444", isPrimary: true },
    ]);
    expect(parsed.map((p) => [p.value, p.isPrimary])).toEqual([
      ["+591 7123 4567", false],
      ["+591 2 244 0011", true],
      ["+591 3 333 4444", false],
    ]);
  });

  it("sin marca, la principal es la primera", () => {
    const parsed = phones.parse([{ value: "1" }, { value: "2" }]);
    expect(primaryValue(parsed)).toBe("1");
  });

  it("pasa los correos a minúsculas y rechaza uno inválido o repetido", () => {
    expect(emails.parse([{ value: " Ana@Banco.BO " }])[0].value).toBe(
      "ana@banco.bo",
    );
    expect(emails.safeParse([{ value: "no-es-correo" }]).success).toBe(false);
    expect(
      emails.safeParse([{ value: "a@b.bo" }, { value: "A@B.BO" }]).success,
    ).toBe(false);
  });

  it("guarda la etiqueta libre solo con el tipo «Otro»", () => {
    const [other, mobile] = phones.parse([
      { value: "1", type: "OTRO", label: "Guardia nocturna" },
      { value: "2", type: "MOVIL", label: "ignorada" },
    ]);
    expect(other.label).toBe("Guardia nocturna");
    expect(mobile.label).toBeNull();
  });

  it(`rechaza más de ${MAX_CONTACT_POINTS}`, () => {
    const rows = Array.from({ length: MAX_CONTACT_POINTS + 1 }, (_, i) => ({
      value: `7000000${i}`,
    }));
    expect(phones.safeParse(rows).success).toBe(false);
  });
});

describe("parseStoredContactPoints", () => {
  it("lee lo que guardó la migración y tolera un JSON roto", () => {
    const stored = [
      { value: "+591 70011223", type: null, label: null, isPrimary: true },
    ];
    expect(parseStoredContactPoints(stored, "PHONE")).toEqual(stored);
    expect(parseStoredContactPoints({ x: 1 }, "PHONE")).toEqual([]);
    const legacy = [{ value: "ana(at)banco", isPrimary: true }];
    expect(parseStoredContactPoints(legacy, "EMAIL")[0].value).toBe(
      "ana(at)banco",
    );
    expect(primaryValue([])).toBeNull();
  });
});
