// tests/integration/related-lessons.int.test.ts
// Lecciones relacionadas en el ticket (AGENTS.md §2.10; decisión 2026-12-10): las parecidas de cualquier proyecto,
// ordenadas por cercanía, sin las escritas desde el mismo ticket ni las del mismo cliente sin texto en común.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { getTicketDocs } from "@/features/tickets/queries/get-ticket-docs";
import {
  createCvFixture,
  createTestPrisma,
  createUserWithRoles,
} from "./test-db";
import { createTicket } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

vi.mock("@/server/files/select-file-store", () => ({
  selectFileStore: () => null,
}));

const db = createTestPrisma();
afterAll(() => db.$disconnect());

describe("lecciones relacionadas", () => {
  it("ordena por cercanía y excluye las propias y las sin texto en común", async () => {
    const f = await createCvFixture(db);
    const word = `zx${randomUUID().slice(0, 8)}`;
    const kind = `qy${randomUUID().slice(0, 8)}`;
    const ticket = await createTicket(db, f, [], "EN_PROGRESO");
    await db.ticket.update({
      where: { id: ticket.id },
      data: { title: `${kind} ${word}`, description: "Sin datos" },
    });
    const coordinator = await createUserWithRoles(db, "Coordinadora", [
      { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
    ]);
    const other = await db.customer.create({
      data: { name: `Otro ${randomUUID()}` },
    });
    const phase = await db.docPhase.create({
      data: { name: `Fase ${randomUUID()}`, order: 1 },
    });
    const project = (customerId: string) =>
      db.docProject.create({
        data: {
          name: `Proyecto ${randomUUID().slice(0, 6)}`,
          customerId,
          ownerId: coordinator.id,
          createdById: coordinator.id,
        },
      });
    const own = await project(f.customer.id);
    const foreign = await project(other.id);
    const lesson = (projectId: string, title: string, ticketId?: string) =>
      db.docDocument.create({
        data: {
          projectId,
          phaseId: phase.id,
          kind: "LECCION",
          title,
          fileName: `${title}.txt`,
          storagePath: `x/${randomUUID()}`,
          sha256: "0".repeat(64),
          sizeBytes: 1,
          mimeType: "text/plain",
          uploadedById: coordinator.id,
          ticketId,
        },
      });
    const weak = await lesson(foreign.id, `${word} apagado`);
    const strong = await lesson(foreign.id, `${kind} ${word} solo`);
    const sameCustomer = await lesson(own.id, `${word} lento`);
    await lesson(own.id, `${kind} ${word}`, ticket.id);
    await lesson(own.id, "Migración de correo");

    const docs = await getTicketDocs(coordinator, ticket.id);
    expect(docs?.related.map((l) => l.id)).toEqual([
      strong.id,
      sameCustomer.id,
      weak.id,
    ]);
    expect(docs?.related[0]).toMatchObject({
      projectName: foreign.name,
      phaseName: phase.name,
      ticket: null,
    });
  });
});
