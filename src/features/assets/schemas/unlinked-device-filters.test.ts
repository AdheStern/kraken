// src/features/assets/schemas/unlinked-device-filters.test.ts
// Filtros de «Sin enlazar» desde la URL (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { toUnlinkedDeviceFilters } from "./unlinked-device-filters";

describe("toUnlinkedDeviceFilters", () => {
  it("lee texto, fuente y motivo, e ignora lo inválido", () => {
    expect(
      toUnlinkedDeviceFilters({ q: " LPZ ", fuente: "INTUNE", motivo: "X" }),
    ).toEqual({ search: "LPZ", source: "INTUNE", reason: null });
    expect(toUnlinkedDeviceFilters({})).toEqual({
      search: "",
      source: null,
      reason: null,
    });
  });
});
