// src/domain/assets/due-warranty-notices.test.ts
// Avisos de garantía por vencer (AGENTS.md §2.12, decisión 2026-12-10): umbrales cruzados, ya avisados, BAJA y vencidas.
import { describe, expect, it } from "vitest";
import { dueWarrantyNotices, type WarrantyAsset } from "./due-warranty-notices";

const TODAY = "2026-12-10";
const asset = (over: Partial<WarrantyAsset>): WarrantyAsset => ({
  id: "a1",
  status: "ASIGNADO",
  warrantyUntil: "2027-02-08",
  sentDays: [],
  ...over,
});
const due = (assets: WarrantyAsset[]) =>
  dueWarrantyNotices(assets, [60, 15], TODAY).map((n) => ({
    id: n.asset.id,
    daysLeft: n.daysLeft,
    markDays: n.markDays,
  }));

describe("dueWarrantyNotices", () => {
  it("avisa al cruzar los 60 días y marca solo ese umbral", () => {
    expect(due([asset({})])).toEqual([
      { id: "a1", daysLeft: 60, markDays: [60] },
    ]);
  });

  it("no avisa antes del umbral mayor", () => {
    expect(due([asset({ warrantyUntil: "2027-02-09" })])).toEqual([]);
  });

  it("a los 15 días avisa el segundo umbral si el primero ya salió", () => {
    const a = asset({ warrantyUntil: "2026-12-25", sentDays: [60] });
    expect(due([a])).toEqual([{ id: "a1", daysLeft: 15, markDays: [15] }]);
  });

  it("un activo cargado a 10 días recibe un solo aviso que marca ambos umbrales", () => {
    const a = asset({ warrantyUntil: "2026-12-20" });
    expect(due([a])).toEqual([{ id: "a1", daysLeft: 10, markDays: [60, 15] }]);
  });

  it("no repite un umbral ya avisado", () => {
    const a = asset({ warrantyUntil: "2026-12-20", sentDays: [60, 15] });
    expect(due([a])).toEqual([]);
  });

  it("avisa el mismo día en que vence y nunca una garantía ya vencida", () => {
    expect(due([asset({ warrantyUntil: TODAY })])[0]?.daysLeft).toBe(0);
    expect(due([asset({ warrantyUntil: "2026-12-09" })])).toEqual([]);
  });

  it("excluye los activos en BAJA y los que no tienen garantía", () => {
    expect(
      due([
        asset({ status: "BAJA", warrantyUntil: "2026-12-20" }),
        asset({ id: "a2", warrantyUntil: null }),
      ]),
    ).toEqual([]);
  });
});
