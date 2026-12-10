// src/domain/tickets/fill-canned-response.test.ts
// Reemplazo de las variables de una respuesta predefinida (AGENTS.md §2.6, decisión 2026-12-10).
import { describe, expect, it } from "vitest";
import {
  type CannedResponseValues,
  fillCannedResponse,
  findUnknownVariables,
} from "./fill-canned-response";

const VALUES: CannedResponseValues = {
  numero: "#42",
  titulo: "VPN caída",
  cliente: "Banco Andino",
  encargado: "Ana Pérez",
  estado: "En progreso",
};

describe("fillCannedResponse", () => {
  it("reemplaza cada variable conocida, también repetida y con espacios", () => {
    expect(
      fillCannedResponse(
        "Hola {{cliente}}: el ticket {{numero}} ({{ titulo }}) está {{estado}}. Lo atiende {{encargado}}. {{numero}}",
        VALUES,
      ),
    ).toBe(
      "Hola Banco Andino: el ticket #42 (VPN caída) está En progreso. Lo atiende Ana Pérez. #42",
    );
  });

  it("deja literal lo que no es una variable de la lista", () => {
    expect(
      fillCannedResponse("{{saldo}} y {{Numero}} y {numero}", VALUES),
    ).toBe("{{saldo}} y {{Numero}} y {numero}");
  });

  it("no reinterpreta el texto de un valor", () => {
    expect(
      fillCannedResponse("{{titulo}}", { ...VALUES, titulo: "{{cliente}}" }),
    ).toBe("{{cliente}}");
  });
});

describe("findUnknownVariables", () => {
  it("lista una vez cada variable desconocida", () => {
    expect(
      findUnknownVariables("{{numero}} {{horas}} {{ bolsa }} {{horas}}"),
    ).toEqual(["horas", "bolsa"]);
    expect(findUnknownVariables("Sin variables")).toEqual([]);
  });
});
