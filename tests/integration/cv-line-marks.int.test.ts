// tests/integration/cv-line-marks.int.test.ts
// Color de fila y seriales en cualquier estado salvo ANULADA (AGENTS.md §2.3, decisión 2026-12-02): se guardan en
// ítems y notas de una versión cerrada y lo que cambió pasa a la línea del mismo linaje de la versión siguiente.
import { afterAll, describe, expect, it } from "vitest";
import { applyLineMarks } from "@/server/sales-control/apply-line-marks";
import { copyVersionContent } from "@/server/sales-control/copy-version-content";
import { createCvFixture, createTestPrisma, createVersion } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

async function inApproval() {
  const f = await createCvFixture(db);
  const line = await db.cvLine.create({
    data: {
      versionId: f.version.id,
      position: 1,
      kind: "ITEM",
      areaId: f.area.id,
      description: "Switch",
      quantity: "2",
      unitCostUsd: "100",
      factor: "2",
      unitSaleUsd: "200",
      pricingSource: "FACTOR",
    },
  });
  const note = await db.cvLine.create({
    data: {
      versionId: f.version.id,
      position: 2,
      kind: "NOTA",
      description: "Initial Term - 36 Months",
    },
  });
  await db.cvVersion.update({
    where: { id: f.version.id },
    data: { status: "EN_APROBACION", submittedAt: new Date() },
  });
  return { f, line, note };
}

const apply = (
  f: Awaited<ReturnType<typeof createCvFixture>>,
  records: { id: string; color: string | null; serials: string[] }[],
) =>
  db.$transaction((tx) => applyLineMarks(tx, f.cv.id, f.version.id, records));

describe("applyLineMarks", () => {
  it("pinta ítems y notas y carga seriales sin repetir en una versión en aprobación", async () => {
    const { f, line, note } = await inApproval();

    const result = await apply(f, [
      { id: line.id, color: "FFFF00", serials: ["S1", "S2", "S1"] },
      { id: note.id, color: "C6EFCE", serials: [] },
    ]);

    expect(result).toMatchObject({ ok: true });
    const saved = await db.cvLine.findMany({
      where: { versionId: f.version.id },
      orderBy: { position: "asc" },
      include: { serials: { orderBy: { serial: "asc" } } },
    });
    expect(saved.map((l) => l.color)).toEqual(["FFFF00", "C6EFCE"]);
    expect(saved[0]?.serials.map((s) => s.serial)).toEqual(["S1", "S2"]);
  });

  it("rechaza seriales en una nota", async () => {
    const { f, note } = await inApproval();

    const result = await apply(f, [
      { id: note.id, color: null, serials: ["S1"] },
    ]);

    expect(result).toEqual({
      ok: false,
      message: "Las notas no llevan seriales.",
    });
  });

  it("copia a la versión siguiente solo lo que cambió", async () => {
    const { f, line } = await inApproval();
    await db.cvVersion.update({
      where: { id: f.version.id },
      data: { status: "APROBADA", approvedAt: new Date() },
    });
    const draft = await createVersion(db, f.cv.id, f.userId, 2);
    await copyVersionContent(db, f.version.id, draft.id, { sameSale: true });
    await db.cvLine.updateMany({
      where: { versionId: draft.id, kind: "ITEM" },
      data: { color: "0070C0" },
    });

    await apply(f, [{ id: line.id, color: null, serials: ["S9"] }]);

    const copied = await db.cvLine.findFirstOrThrow({
      where: { versionId: draft.id, kind: "ITEM" },
      include: { serials: true },
    });
    expect(copied.serials.map((s) => s.serial)).toEqual(["S9"]);
    expect(copied.color).toBe("0070C0");
  });
});
