// tests/integration/cv-fx-adjust.int.test.ts
// Ajuste del TC por Administración en cualquier estado (AGENTS.md §2.3, decisión 2026-12-02): guarda quién y
// cuándo, audita y lleva el TC nuevo a la versión siguiente solo donde conservaba el anterior.
import { afterAll, describe, expect, it } from "vitest";
import { adjustCvFx } from "@/server/sales-control/adjust-cv-fx";
import { copyVersionContent } from "@/server/sales-control/copy-version-content";
import { createCvFixture, createTestPrisma, createVersion } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

async function approvedWithDraft() {
  const f = await createCvFixture(db);
  await db.cvVersion.update({
    where: { id: f.version.id },
    data: { status: "APROBADA", approvedAt: new Date() },
  });
  const draft = await createVersion(db, f.cv.id, f.userId, 2);
  await copyVersionContent(db, f.version.id, draft.id, { sameSale: true });
  return { f, draft };
}

const adjust = (
  f: Awaited<ReturnType<typeof createCvFixture>>,
  rates: { costFxRate: string; saleFxRate: string },
) =>
  db.$transaction((tx) =>
    adjustCvFx(tx, {
      versionId: f.version.id,
      cvId: f.cv.id,
      actorId: f.userId,
      ...rates,
    }),
  );

describe("adjustCvFx", () => {
  it("ajusta el TC de la aprobada con su marca, lo audita y lo copia a la versión siguiente", async () => {
    const { f, draft } = await approvedWithDraft();

    await adjust(f, { costFxRate: "6.97", saleFxRate: "6.90" });

    const saved = await db.cvVersion.findUniqueOrThrow({
      where: { id: f.version.id },
    });
    expect(saved.status).toBe("APROBADA");
    expect(saved.saleFxRate.toString()).toBe("6.9");
    expect(saved.costFxRate.toString()).toBe("6.97");
    expect(saved.fxAdjustedById).toBe(f.userId);
    expect(saved.fxAdjustedAt).not.toBeNull();
    const audit = await db.auditEvent.findFirstOrThrow({
      where: { entityId: f.version.id, action: "AJUSTE_TC" },
    });
    expect(audit.before).toEqual({ saleFxRate: "6.96" });
    expect(audit.after).toEqual({ saleFxRate: "6.90" });
    const copied = await db.cvVersion.findUniqueOrThrow({
      where: { id: draft.id },
    });
    expect(copied.saleFxRate.toString()).toBe("6.9");
  });

  it("no pisa el TC que la versión siguiente ya cambió", async () => {
    const { f, draft } = await approvedWithDraft();
    await db.cvVersion.update({
      where: { id: draft.id },
      data: { saleFxRate: "6.95" },
    });

    await adjust(f, { costFxRate: "6.97", saleFxRate: "6.90" });

    const following = await db.cvVersion.findUniqueOrThrow({
      where: { id: draft.id },
    });
    expect(following.saleFxRate.toString()).toBe("6.95");
    expect(following.fxAdjustedAt).toBeNull();
  });

  it("sin cambio de TC no marca ni audita", async () => {
    const { f } = await approvedWithDraft();

    await adjust(f, { costFxRate: "6.9700", saleFxRate: "6.96" });

    const saved = await db.cvVersion.findUniqueOrThrow({
      where: { id: f.version.id },
    });
    expect(saved.fxAdjustedAt).toBeNull();
    expect(
      await db.auditEvent.count({
        where: { entityId: f.version.id, action: "AJUSTE_TC" },
      }),
    ).toBe(0);
  });
});
