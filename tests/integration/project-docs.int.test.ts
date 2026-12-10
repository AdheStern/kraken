// tests/integration/project-docs.int.test.ts
// Proyecto de tickets enlazado con la documentación (AGENTS.md §2.10; decisión 2026-12-10): lo enlaza quien crea sus
// tickets, solo con proyectos de su cliente; sus tickets heredan el enlace para escribir su lección y quitarlo no
// toca las lecciones ya escritas. Enlazar y quitar se auditan sobre el proyecto.
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTicketLesson } from "@/features/tickets/actions/create-ticket-lesson";
import { linkProjectDocProject } from "@/features/tickets/actions/link-project-doc-project";
import { unlinkProjectDocProject } from "@/features/tickets/actions/unlink-project-doc-project";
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
  root = await mkdtemp(join(tmpdir(), "kraken-project-docs-"));
  store = new LocalFileStore(root);
});
afterAll(async () => {
  await db.$disconnect();
  await rm(root, { recursive: true, force: true });
});

async function fixture() {
  const f = await createCvFixture(db);
  const coordinator = await createUserWithRoles(db, "Coordinadora", [
    { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
  ]);
  const project = await db.project.create({
    data: {
      name: `Migración ${randomUUID().slice(0, 6)}`,
      customerId: f.customer.id,
      createdById: coordinator.id,
      areas: { create: { areaId: f.area.id } },
    },
  });
  const ticket = await createTicket(db, f, []);
  await db.ticket.update({
    where: { id: ticket.id },
    data: { projectId: project.id },
  });
  const docProject = (customerId: string) =>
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
  return { f, project, ticket, coordinator, docProject, phase };
}

describe("proyecto de tickets enlazado con la documentación", () => {
  it("enlaza solo proyectos de su cliente y lo audita", async () => {
    const { f, project, coordinator, docProject } = await fixture();
    sessionUser = coordinator;
    const own = await docProject(f.customer.id);
    const other = await docProject(
      (await db.customer.create({ data: { name: `Otro ${randomUUID()}` } })).id,
    );
    const link = { projectId: project.id, docProjectId: own.id };
    expect((await linkProjectDocProject(link)).ok).toBe(true);
    expect((await linkProjectDocProject(link)).ok).toBe(true);
    expect(
      await linkProjectDocProject({
        projectId: project.id,
        docProjectId: other.id,
      }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect((await unlinkProjectDocProject(link)).ok).toBe(true);
    const audit = await db.auditEvent.findMany({
      where: { entity: "tickets.proyecto", entityId: project.id },
      orderBy: { createdAt: "asc" },
      select: { action: true },
    });
    expect(audit.map((a) => a.action)).toEqual([
      "ENLAZAR_DOCUMENTACION",
      "DESENLAZAR_DOCUMENTACION",
    ]);
  });

  it("un ingeniero del área no ve el proyecto ni lo enlaza", async () => {
    const { f, project, docProject } = await fixture();
    const own = await docProject(f.customer.id);
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    expect(
      await linkProjectDocProject({
        projectId: project.id,
        docProjectId: own.id,
      }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("sus tickets heredan el enlace y quitarlo conserva la lección", async () => {
    const { f, project, ticket, coordinator, docProject, phase } =
      await fixture();
    sessionUser = coordinator;
    const own = await docProject(f.customer.id);
    const link = { projectId: project.id, docProjectId: own.id };
    await linkProjectDocProject(link);
    const created = await createTicketLesson({
      ticketId: ticket.id,
      projectId: own.id,
      phaseId: phase.id,
      title: "Ventana de corte",
      markdown: "Coordinar la ventana con el cliente.",
    });
    if (!created.ok) throw new Error(created.error.message);
    await unlinkProjectDocProject(link);
    const document = await db.docDocument.findUniqueOrThrow({
      where: { id: created.data.documentId },
    });
    expect(document).toMatchObject({ kind: "LECCION", ticketId: ticket.id });
  });
});
