// src/features/assets/components/intake/asset-intake.test.ts
// Lecturas del ingreso de activos (AGENTS.md §2.12): van al modelo activo y ningún serial se repite.
import { describe, expect, it } from "vitest";
import { assetIntakeSchema } from "../../schemas/asset-intake-schema";
import {
  addIntakeSerial,
  EMPTY_LOT,
  type IntakeLot,
  removeIntakeSerial,
  toIntakeInput,
} from "./asset-intake";

const ID = "01a251be-1ff7-7685-99a3-f7e6fe039fbd";
const lot = (key: string, over: Partial<IntakeLot> = {}): IntakeLot => ({
  ...EMPTY_LOT,
  key,
  categoryId: ID,
  ...over,
});

describe("ingreso de activos", () => {
  it("suma el serial al modelo activo", () => {
    const result = addIntakeSerial([lot("a"), lot("b")], "b", " S1 ");
    expect(result.ok && result.lots.map((l) => l.serials)).toEqual([
      [],
      ["S1"],
    ]);
  });

  it("rechaza un serial repetido en otro modelo, sin distinguir mayúsculas", () => {
    const lots = [lot("a", { serials: ["S1"] }), lot("b")];
    expect(addIntakeSerial(lots, "b", "s1").ok).toBe(false);
  });

  it("exige la categoría antes de escanear", () => {
    expect(addIntakeSerial([lot("a", { categoryId: "" })], "a", "S1").ok).toBe(
      false,
    );
  });

  it("quita un serial y no envía los modelos sin seriales", () => {
    const lots = removeIntakeSerial(
      [lot("a", { serials: ["S1", "S2"] }), lot("b", { serials: ["S3"] })],
      "S3",
    );
    const input = toIntakeInput(ID, lots);
    expect(input.lots.map((l) => l.serials)).toEqual([["S1", "S2"]]);
    expect(assetIntakeSchema.safeParse(input).success).toBe(true);
  });

  it("limita el ingreso a 50 equipos", () => {
    const serials = Array.from({ length: 51 }, (_, i) => `S${i}`);
    const input = toIntakeInput(ID, [lot("a", { serials })]);
    expect(assetIntakeSchema.safeParse(input).success).toBe(false);
  });
});
