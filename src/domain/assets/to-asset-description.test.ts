// src/domain/assets/to-asset-description.test.ts
// Descripción corta de un activo con su capacidad (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { toAssetDescription } from "./to-asset-description";

describe("toAssetDescription", () => {
  it("une marca y modelo y suma la capacidad si la tiene", () => {
    expect(
      toAssetDescription({
        brand: { name: "Dell" },
        model: "Latitude",
        capacityGb: null,
      }),
    ).toBe("Dell Latitude");
    expect(
      toAssetDescription({
        brand: { name: "Kingston" },
        model: null,
        capacityGb: 64,
      }),
    ).toBe("Kingston · 64 GB");
    expect(
      toAssetDescription({ brand: null, model: null, capacityGb: 2048 }),
    ).toBe("2 TB");
    expect(
      toAssetDescription({ brand: null, model: null, capacityGb: null }),
    ).toBe("");
  });
});
