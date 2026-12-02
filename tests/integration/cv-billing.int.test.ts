// tests/integration/cv-billing.int.test.ts
// N° de factura y cobro por línea en cualquier estado (AGENTS.md §2.3, decisión 2026-12-02): el servidor pone la
// hora y quién cobró, desmarcar los borra, una versión nueva los conserva y un CV duplicado no.
import { afterAll, describe, expect, it } from "vitest";
import { applyLineBilling } from "@/server/sales-control/apply-line-billing";
import { copyVersionContent } from "@/server/sales-control/copy-version-content";
import { createCvFixture, createTestPrisma, createVersion } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

type Fixture = Awaited<ReturnType<typeof createCvFixture>>;

async function approved() {
  const f = await createCvFixture(db);
  const line = await db.cvLine.create({
    data: {
      versionId: f.version.id,
      position: 1,
      kind: "ITEM",
      areaId: f.area.id,
      description: "Licencia",
      quantity: "1",
      unitCostUsd: "100",
      factor: "2",
      unitSaleUsd: "200",
      pricingSource: "FACTOR",
    },
  });
  await db.cvVersion.update({
    where: { id: f.version.id },
    data: { status: "APROBADA", approvedAt: new Date() },
  });
  return { f, line };
}

const bill = (
  f: Fixture,
  records: { id: string; invoiceNumber: string | null; collected: boolean }[],
) =>
  db.$transaction((tx) =>
    applyLineBilling(tx, f.cv.id, f.version.id, records, f.userId),
  );

describe("applyLineBilling", () => {
  it("marca el cobro con hora y actor en la aprobada y lo desmarca", async () => {
    const { f, line } = await approved();

    await bill(f, [{ id: line.id, invoiceNumber: "F-001", collected: true }]);
    const collected = await db.cvLine.findUniqueOrThrow({
      where: { id: line.id },
    });
    expect(collected.invoiceNumber).toBe("F-001");
    expect(collected.collectedById).toBe(f.userId);
    expect(collected.collectedAt).not.toBeNull();

    await bill(f, [{ id: line.id, invoiceNumber: "F-001", collected: false }]);
    const pending = await db.cvLine.findUniqueOrThrow({
      where: { id: line.id },
    });
    expect(pending).toMatchObject({ collectedAt: null, collectedById: null });
  });

  it("la base rechaza un cobro sin quién lo marcó", async () => {
    const { line } = await approved();
    await expect(
      db.cvLine.update({
        where: { id: line.id },
        data: { collectedAt: new Date() },
      }),
    ).rejects.toThrow(/linea_cobro_ck/);
  });

  it("una versión nueva conserva factura y cobro; un CV duplicado no", async () => {
    const { f, line } = await approved();
    await bill(f, [{ id: line.id, invoiceNumber: "F-002", collected: true }]);

    const next = await createVersion(db, f.cv.id, f.userId, 2);
    await copyVersionContent(db, f.version.id, next.id, { sameSale: true });
    const other = await createCvFixture(db);
    await copyVersionContent(db, f.version.id, other.version.id, {
      sameSale: false,
    });

    const kept = await db.cvLine.findFirstOrThrow({
      where: { versionId: next.id },
    });
    expect(kept.invoiceNumber).toBe("F-002");
    expect(kept.collectedAt).not.toBeNull();
    const fresh = await db.cvLine.findFirstOrThrow({
      where: { versionId: other.version.id },
    });
    expect(fresh).toMatchObject({ invoiceNumber: null, collectedAt: null });
  });
});
