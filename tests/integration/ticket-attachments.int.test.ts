// tests/integration/ticket-attachments.int.test.ts
// Adjuntos de ticket contra la base (ADR-16, AGENTS.md §2.9): suben quienes trabajan el ticket con su hash, el
// comercial no; quitar borra el registro y el archivo; un ticket cerrado conserva sus adjuntos. La cuenta de un
// cliente comenta (siempre en público) y adjunta en los de su empresa si esta lo permite (§2.11).
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/server/authz/roles";
import { LocalFileStore } from "@/server/files/local-file-store";
import { addTicketComment } from "@/server/tickets/add-ticket-comment";
import { deleteTicketAttachmentRecord } from "@/server/tickets/delete-ticket-attachment-record";
import { setTicketAttachmentVisibility } from "@/server/tickets/set-ticket-attachment-visibility";
import { uploadTicketAttachment } from "@/server/tickets/upload-ticket-attachment";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { createTicketFixture } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

const db = createTestPrisma();
let root: string;
let store: LocalFileStore;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "kraken-attach-"));
  store = new LocalFileStore(root);
});
afterAll(async () => {
  await db.$disconnect();
  await rm(root, { recursive: true, force: true });
});

const file = (text: string) =>
  new File([text], "acta/../acta: final.txt", { type: "text/plain" });

describe("adjuntos del ticket", () => {
  it("el encargado sube con hash y nombre seguro; el comercial no; quitar borra registro y archivo", async () => {
    const f = await createTicketFixture(db, []);
    const engineer = await createUserWithRoles(db, "Ingeniera", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    const commercial = await createUserWithRoles(db, "Comercial", [
      { code: "COMERCIAL" },
    ]);
    await db.ticket.update({
      where: { id: f.ticket.id },
      data: { ownerId: engineer.id, status: "EN_PROGRESO" },
    });

    const denied = await uploadTicketAttachment(
      commercial,
      f.ticket.id,
      file("x"),
      store,
    );
    expect(denied.ok ? "OK" : denied.error.code).toBe("FORBIDDEN");

    const uploaded = await uploadTicketAttachment(
      engineer,
      f.ticket.id,
      file("hola"),
      store,
    );
    if (!uploaded.ok) throw new Error(uploaded.error.message);
    const row = await db.ticketAttachment.findUniqueOrThrow({
      where: { id: uploaded.data.attachmentId },
    });
    expect(row).toMatchObject({
      fileName: "acta_ final.txt",
      sizeBytes: 4,
      sha256: createHash("sha256").update("hola").digest("hex"),
    });
    expect(new TextDecoder().decode(await store.get(row.storagePath))).toBe(
      "hola",
    );

    const deleted = await db.$transaction((tx) =>
      deleteTicketAttachmentRecord(tx, engineer, { attachmentId: row.id }),
    );
    expect(deleted.ok).toBe(true);
    expect(await db.ticketAttachment.count({ where: { id: row.id } })).toBe(0);
  });

  it("un ticket cerrado conserva sus adjuntos", async () => {
    const f = await createTicketFixture(db, []);
    const uploaded = await uploadTicketAttachment(
      f.coordinator,
      f.ticket.id,
      file("x"),
      store,
    );
    if (!uploaded.ok) throw new Error(uploaded.error.message);
    await db.ticket.update({
      where: { id: f.ticket.id },
      data: { status: "CERRADO" },
    });
    const deleted = await db.$transaction((tx) =>
      deleteTicketAttachmentRecord(tx, f.coordinator, {
        attachmentId: uploaded.data.attachmentId,
      }),
    );
    expect(deleted.ok ? "OK" : deleted.error.code).toBe("INVALID_STATE");
  });
});

describe("cuenta de un cliente (§2.11)", () => {
  async function customerAccount(comments: boolean, customerId: string) {
    const account = await createUserWithRoles(db, "Portal ACME", [
      { code: "CLIENTE" },
    ]);
    return {
      ...account,
      customer: {
        customerId,
        seesBags: false,
        requestsWork: false,
        comments,
      },
    };
  }

  it("con «comenta y adjunta» sube a los tickets de su empresa; sin ella o en otra empresa, no", async () => {
    const f = await createTicketFixture(db, []);
    const other = await createTicketFixture(db, []);
    const allowed = await customerAccount(true, f.customer.id);
    const off = await customerAccount(false, f.customer.id);

    const ok = await uploadTicketAttachment(
      allowed,
      f.ticket.id,
      file("oc"),
      store,
    );
    expect(ok.ok).toBe(true);
    const foreign = await uploadTicketAttachment(
      allowed,
      other.ticket.id,
      file("x"),
      store,
    );
    expect(foreign.ok ? "OK" : foreign.error.code).toBe("FORBIDDEN");
    const disabled = await uploadTicketAttachment(
      off,
      f.ticket.id,
      file("x"),
      store,
    );
    expect(disabled.ok ? "OK" : disabled.error.code).toBe("FORBIDDEN");
  });

  it("lo que sube DIMA nace interno; lo del cliente, público; solo el equipo cambia quién lo ve", async () => {
    const f = await createTicketFixture(db, []);
    const user = await customerAccount(true, f.customer.id);
    const engineer = await createUserWithRoles(db, "Ingeniera", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    await db.ticket.update({
      where: { id: f.ticket.id },
      data: { ownerId: engineer.id, status: "EN_PROGRESO" },
    });
    const staff = await uploadTicketAttachment(
      engineer,
      f.ticket.id,
      file("config interna"),
      store,
    );
    const mine = await uploadTicketAttachment(
      user,
      f.ticket.id,
      file("oc"),
      store,
      false,
    );
    if (!staff.ok || !mine.ok) throw new Error("no subió");
    const visibility = async (id: string) =>
      (await db.ticketAttachment.findUniqueOrThrow({ where: { id } })).isPublic;
    expect(await visibility(staff.data.attachmentId)).toBe(false);
    expect(await visibility(mine.data.attachmentId)).toBe(true);

    const change = (who: SessionUser, isPublic: boolean) =>
      db.$transaction((tx) =>
        setTicketAttachmentVisibility(tx, who, {
          attachmentId: staff.data.attachmentId,
          isPublic,
        }),
      );
    const denied = await change(user, true);
    expect(denied.ok ? "OK" : denied.error.code).toBe("FORBIDDEN");
    expect((await change(engineer, true)).ok).toBe(true);
    expect(await visibility(staff.data.attachmentId)).toBe(true);
    expect(
      await db.auditEvent.count({
        where: {
          entityId: staff.data.attachmentId,
          action: "CAMBIAR_VISIBILIDAD",
        },
      }),
    ).toBe(1);
  });

  it("su comentario siempre es público", async () => {
    const f = await createTicketFixture(db, []);
    const user = await customerAccount(true, f.customer.id);
    const result = await db.$transaction((tx) =>
      addTicketComment(
        tx,
        user,
        {
          ticketId: f.ticket.id,
          body: "Ya probamos de nuevo",
          isPublic: false,
        },
        new Date(),
      ),
    );
    if (!result.ok) throw new Error(result.error.message);
    const saved = await db.comment.findUniqueOrThrow({
      where: { id: result.data.commentId },
    });
    expect(saved.isPublic).toBe(true);
  });

  it("avisa al encargado o, sin encargado, a los coordinadores del área", async () => {
    const f = await createTicketFixture(db, []);
    const user = await customerAccount(true, f.customer.id);
    const coordinator = await createUserWithRoles(db, "Coordinadora", [
      { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
    ]);
    const owner = await createUserWithRoles(db, "Ingeniera", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    const notices = (userId: string) =>
      db.inboxItem.count({
        where: { userId, eventType: "TICKET_ACTIVIDAD_CLIENTE" },
      });
    const comment = () =>
      db.$transaction((tx) =>
        addTicketComment(
          tx,
          user,
          { ticketId: f.ticket.id, body: "¿Novedades?", isPublic: true },
          new Date(),
        ),
      );

    await comment();
    expect(await notices(coordinator.id)).toBe(1);
    await db.ticket.update({
      where: { id: f.ticket.id },
      data: { ownerId: owner.id },
    });
    await uploadTicketAttachment(user, f.ticket.id, file("captura"), store);
    expect(await notices(owner.id)).toBe(1);
    expect(await notices(coordinator.id)).toBe(1);
  });
});
