// src/domain/assets/device-sync/read-only-profile-fields.test.ts
// Campos de solo lectura de la ficha de TI según su fuente (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { toReadOnlyProfileFields } from "./read-only-profile-fields";

describe("toReadOnlyProfileFields", () => {
  it("una ficha manual no bloquea nada", () => {
    expect(toReadOnlyProfileFields("MANUAL")).toEqual([]);
  });

  it("Entra bloquea nombre, sistema y dominio, pero no el cifrado", () => {
    expect(toReadOnlyProfileFields("ENTRA")).toEqual([
      "hostname",
      "operatingSystem",
      "osVersion",
      "isDomainJoined",
    ]);
  });

  it("Intune bloquea también el cifrado", () => {
    expect(toReadOnlyProfileFields("INTUNE")).toContain("isDiskEncrypted");
  });
});
