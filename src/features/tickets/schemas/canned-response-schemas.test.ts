// src/features/tickets/schemas/canned-response-schemas.test.ts
// Validación de una respuesta predefinida (AGENTS.md §2.6): el texto solo admite las variables de la lista cerrada.
import { describe, expect, it } from "vitest";
import { cannedResponseSchema } from "./canned-response-schemas";

const base = {
  id: null,
  areaId: "00000000-0000-4000-8000-0000000000a1",
  name: "Pedido recibido",
  body: "Hola {{cliente}}: recibimos el ticket {{numero}}.",
  isPublic: true,
};

describe("cannedResponseSchema", () => {
  it("acepta un texto con variables conocidas", () => {
    expect(cannedResponseSchema.safeParse(base).success).toBe(true);
  });

  it("rechaza una variable desconocida y dice cuáles valen", () => {
    const result = cannedResponseSchema.safeParse({
      ...base,
      body: "Te quedan {{horas}} en {{bolsa}}.",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      "Variable desconocida: {{horas}}, {{bolsa}}. Usa solo {{numero}}, {{titulo}}, {{cliente}}, {{encargado}}, {{estado}}.",
    );
  });

  it("exige nombre y texto", () => {
    expect(
      cannedResponseSchema.safeParse({ ...base, name: " ", body: "" }).success,
    ).toBe(false);
  });

  it("limita el texto a 4000 caracteres", () => {
    expect(
      cannedResponseSchema.safeParse({ ...base, body: "a".repeat(4001) })
        .success,
    ).toBe(false);
  });
});
