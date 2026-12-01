// src/domain/customers/contact-matching.test.ts
// Aviso de duplicados al crear un contacto (decisión 2026-11-06): correo, teléfono y nombre; una persona una vez.
import { describe, expect, it } from "vitest";
import { findContactMatches, type MatchCandidate } from "./contact-matching";

const candidate = (over: Partial<MatchCandidate>): MatchCandidate => ({
  contactId: "c1",
  personId: "p1",
  name: "José Luis Pérez",
  emails: ["jlperez@banco.bo"],
  phones: ["+591 71234567"],
  company: { kind: "CLIENTE", id: "banco", name: "Banco" },
  position: "Gerente de TI",
  isActive: true,
  ...over,
});

describe("findContactMatches", () => {
  it("reconoce el mismo correo sin importar mayúsculas", () => {
    const [m] = findContactMatches(
      { name: "Otro", emails: ["JLPerez@Banco.bo"], phones: [] },
      [candidate({})],
    );
    expect(m.reasons).toEqual(["CORREO"]);
  });

  it("reconoce el teléfono con o sin 591 y el nombre contenido en el otro", () => {
    const [m] = findContactMatches(
      { name: "jose perez", emails: [], phones: ["71234567"] },
      [candidate({})],
    );
    expect(m.reasons).toEqual(["TELEFONO", "NOMBRE"]);
  });

  it("un solo nombre de pila no basta", () => {
    expect(
      findContactMatches({ name: "José", emails: [], phones: [] }, [
        candidate({}),
      ]),
    ).toEqual([]);
  });

  it("muestra a cada persona una vez, con su puesto activo", () => {
    const matches = findContactMatches(
      { name: "José Luis Pérez", emails: [], phones: [] },
      [
        candidate({
          contactId: "viejo",
          isActive: false,
          company: { kind: "CLIENTE", id: "minera", name: "Minera" },
        }),
        candidate({ contactId: "actual" }),
      ],
    );
    expect(matches.map((m) => m.contactId)).toEqual(["actual"]);
  });

  it("coincide si cualquiera de sus correos o teléfonos está en la lista del otro (decisión 2026-12-01)", () => {
    const [m] = findContactMatches(
      { name: "Otro", emails: ["nuevo@x.bo"], phones: ["+591 2 244 0011"] },
      [
        candidate({
          emails: ["viejo@x.bo", "nuevo@x.bo"],
          phones: ["70000000", "22440011"],
        }),
      ],
    );
    expect(m.reasons).toEqual(["CORREO", "TELEFONO"]);
  });
});
