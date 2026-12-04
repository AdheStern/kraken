// src/domain/assets/asset-condition.test.ts
// Condición física y entrega (AGENTS.md §2.12, decisión 2026-12-04).
import { describe, expect, it } from "vitest";
import {
  ASSET_CONDITIONS,
  canDeliverCondition,
  needsDeliveryWarning,
} from "./asset-condition";

describe("condición de un activo", () => {
  it("solo el inoperativo no se entrega y solo el daño grave advierte", () => {
    expect(ASSET_CONDITIONS.filter((c) => !canDeliverCondition(c))).toEqual([
      "INOPERATIVO",
    ]);
    expect(ASSET_CONDITIONS.filter(needsDeliveryWarning)).toEqual([
      "DANO_GRAVE",
    ]);
  });
});
