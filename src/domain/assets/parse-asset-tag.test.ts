// src/domain/assets/parse-asset-tag.test.ts
// Etiqueta escrita a mano al corregir la de un activo (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { parseAssetTag } from "./parse-asset-tag";

describe("parseAssetTag", () => {
  it("acepta la etiqueta completa, en minúsculas, sin guion o solo el número", () => {
    expect(parseAssetTag("DIMA-00123")).toBe("DIMA-00123");
    expect(parseAssetTag(" dima-123 ")).toBe("DIMA-00123");
    expect(parseAssetTag("DIMA123")).toBe("DIMA-00123");
    expect(parseAssetTag("123")).toBe("DIMA-00123");
  });

  it("más de cinco dígitos se conservan", () => {
    expect(parseAssetTag("DIMA-123456")).toBe("DIMA-123456");
  });

  it("rechaza otro formato o el cero", () => {
    expect(parseAssetTag("ACT-LP-00001")).toBeNull();
    expect(parseAssetTag("DIMA-12A")).toBeNull();
    expect(parseAssetTag("DIMA-00000")).toBeNull();
    expect(parseAssetTag("")).toBeNull();
  });
});
