// tests/integration/ticket-docs.int.test.ts
// Documentación desde el ticket (AGENTS.md §2.10; decisión 2026-12-09): quien lo gestiona lo enlaza con un proyecto
// de documentación de su cliente, nunca de otro; la lección exige el ticket resuelto o cerrado y el proyecto
// enlazado, y guarda su ticket. Enlazar y quitar se auditan sobre el ticket.
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTicketLesson } from "@/features/tickets/actions/create-ticket-lesson";
import { linkTicketDocProject } from "@/features/tickets/actions/link-ticket-doc-project";
import { unlinkTicketDocProject } from "@/features/tickets/actions/unlink-ticket-doc-project";
import type { SessionUser } from "@/server/authz/roles";
import { LocalFileStore } from "@/server/files/local-file-store";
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

let sessionUser: SessionUser | null = null;
vi.mock("@/server/session", () => ({
  getSessionUser: async () => sessionUser,
}));

let store: LocalFileStore;
vi.mock("@/server/files/select-file-store", () => ({
  selectFileStore: () => store,
}));

const db = createTestPrisma();
let root: string;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "kraken-ticket-docs-"));
  store = new LocalFileStore(root);
});
afterAll(async () => {
  await db.$disconnect();
  await rm(root, { recursive: true, force: true });
});

async function fixture(status: "EN_PROGRESO" | "RESUELTO" = "RESUELTO") {
  const f = await createCvFixture(db);
  const ticket = await createTicket(db, f, [], status);
  const coordinator = await createUserWithRoles(db, "Coordinadora", [
    { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
  ]);
  const project = (customerId: string) =>
    db.docProject.create({
      data: {
        name: `Data center ${randomUUID().slice(0, 6)}`,
        customerId,
        ownerId: coordinator.id,
        createdById: coordinator.id,
      },
    });
  const phase = await db.docPhase.create({
    data: { name: `Cierre ${randomUUID()}`, order: 1 },
  });
  return { f, ticket, coordinator, project, phase };
}

const lesson = (ticketId: string, projectId: string, phaseId: string) =>
  createTicketLesson({
    ticketId,
    projectId,
    phaseId,
    title: "UPS sin carga",
    markdown: "Revisar la carga de la UPS antes del corte.",
  });

describe("documentación desde el ticket", () => {
  it("enlaza solo proyectos del cliente del ticket y lo audita", async () => {
    const { f, ticket, coordinator, project } = await fixture();
    sessionUser = coordinator;
    const own = await project(f.customer.id);
    const other = await project(
      (await db.customer.create({ data: { name: `Otro ${randomUUID()}` } })).id,
    );
    const link = { ticketId: ticket.id, projectId: own.id };
    expect((await linkTicketDocProject(link)).ok).toBe(true);
    expect((await linkTicketDocProject(link)).ok).toBe(true);
    expect(
      await linkTicketDocProject({ ticketId: ticket.id, projectId: other.id }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect((await unlinkTicketDocProject(link)).ok).toBe(true);
    const audit = await db.auditEvent.findMany({
      where: { entity: "tickets.ticket", entityId: ticket.id },
      orderBy: { createdAt: "asc" },
      select: { action: true },
    });
    expect(audit.map((a) => a.action)).toEqual([
      "ENLAZAR_DOCUMENTACION",
      "DESENLAZAR_DOCUMENTACION",
    ]);
  });

  it("un ingeniero ajeno al ticket no lo enlaza", async () => {
    const { f, ticket, project } = await fixture();
    const own = await project(f.customer.id);
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    expect(
      await linkTicketDocProject({ ticketId: ticket.id, projectId: own.id }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("la lección exige el proyecto enlazado y guarda su ticket", async () => {
    const { f, ticket, coordinator, project, phase } = await fixture();
    sessionUser = coordinator;
    const own = await project(f.customer.id);
    expect(await lesson(ticket.id, own.id, phase.id)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    await linkTicketDocProject({ ticketId: ticket.id, projectId: own.id });
    const created = await lesson(ticket.id, own.id, phase.id);
    if (!created.ok) throw new Error(created.error.message);
    const document = await db.docDocument.findUniqueOrThrow({
      where: { id: created.data.documentId },
    });
    expect(document).toMatchObject({ kind: "LECCION", ticketId: ticket.id });
  });

  it("con el ticket en progreso no se escribe la lección", async () => {
    const { f, ticket, coordinator, project, phase } =
      await fixture("EN_PROGRESO");
    sessionUser = coordinator;
    const own = await project(f.customer.id);
    await linkTicketDocProject({ ticketId: ticket.id, projectId: own.id });
    expect(await lesson(ticket.id, own.id, phase.id)).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
  });
});
