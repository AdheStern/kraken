// tests/integration/audit-subjects.int.test.ts
// Nombre de lo que tocó cada evento del visor de auditoría (ADR-14): un id que no es uuid, como el
// «directorio» de la exportación de contactos, queda sin nombre en vez de tumbar la página.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { resolveAuditSubjects } from "@/features/admin/queries/resolve-audit-subjects";
import { createTestPrisma } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

describe("resolveAuditSubjects", () => {
  it("ignora los ids que no son uuid y sigue nombrando el resto", async () => {
    const userId = randomUUID();
    await db.user.create({
      data: { id: userId, name: "Ana Auditada", email: `${userId}@dima.test` },
    });
    const labels = await resolveAuditSubjects([
      { entity: "core.cliente_contacto", entityId: "directorio" },
      { entity: "core.cliente_contacto", entityId: randomUUID() },
      { entity: "auth.user", entityId: userId },
    ]);
    expect([...labels]).toEqual([[`auth.user|${userId}`, "Ana Auditada"]]);
  });
});
