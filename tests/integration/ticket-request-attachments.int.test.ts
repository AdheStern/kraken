// tests/integration/ticket-request-attachments.int.test.ts
// Adjuntos de una solicitud de ticket contra la base (AGENTS.md §2.6, ADR-16): los sube solo quien la pidió y
// mientras siga pendiente, y al crearse el ticket desde ella pasan a ser del ticket; un adjunto sin dueño no entra.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LocalFileStore } from "@/server/files/local-file-store";
import { createTicketRecord } from "@/server/tickets/create-ticket-record";
import { createTicketRequestRecord } from "@/server/tickets/create-ticket-request-record";
import { uploadTicketRequestAttachment } from "@/server/tickets/upload-ticket-request-attachment";
import {
  createHourBagFixture,
  createTestPrisma,
  createUserWithRoles,
} from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

const db = createTestPrisma();
const NOW = new Date("2026-12-08T14:00:00Z");
let store: LocalFileStore;
let root: string;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "kraken-request-attach-"));
  store = new LocalFileStore(root);
});
afterAll(async () => {
  await db.$disconnect();
  await rm(root, { recursive: true, force: true });
});

const file = (text: string) =>
  new File([text], "captura.png", { type: "image/png" });

async function pendingRequest() {
  const f = await createHourBagFixture(db);
  const requester = await createUserWithRoles(db, "Solicitante", []);
  const coordinator = await createUserWithRoles(db, "Coordinadora", [
    { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
  ]);
  const created = await db.$transaction((tx) =>
    createTicketRequestRecord(
      tx,
      requester,
      { areaId: f.area.id, title: "VPN", description: "No conecta." },
      NOW,
    ),
  );
  if (!created.ok) throw new Error(created.error.message);
  const { requestId } = created.data;
  const createTicket = () =>
    db.$transaction((tx) =>
      createTicketRecord(
        tx,
        coordinator,
        {
          kind: "SOPORTE",
          customerId: f.customer.id,
          cityId: f.city.id,
          areaIds: [f.area.id],
          projectId: null,
          bagId: null,
          priority: "MEDIA",
          slaModality: "H8X5",
          title: "VPN",
          description: "No conecta.",
          ownerId: null,
          requestId,
        },
        NOW,
      ),
    );
  return { requester, coordinator, requestId, createTicket };
}

describe("adjuntos de la solicitud de ticket", () => {
  it("solo quien la pidió adjunta; al crear el ticket pasan a ser suyos", async () => {
    const { requester, coordinator, requestId, createTicket } =
      await pendingRequest();
    const denied = await uploadTicketRequestAttachment(
      coordinator,
      requestId,
      file("x"),
      store,
    );
    expect(denied.ok ? "OK" : denied.error.code).toBe("NOT_FOUND");

    const uploaded = await uploadTicketRequestAttachment(
      requester,
      requestId,
      file("png"),
      store,
    );
    if (!uploaded.ok) throw new Error(uploaded.error.message);
    const id = uploaded.data.attachmentId;
    expect(
      await db.ticketAttachment.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ requestId, ticketId: null, uploadedById: requester.id });

    const ticket = await createTicket();
    if (!ticket.ok) throw new Error(ticket.error.message);
    expect(
      await db.ticketAttachment.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ requestId, ticketId: ticket.data.ticketId });

    const late = await uploadTicketRequestAttachment(
      requester,
      requestId,
      file("tarde"),
      store,
    );
    expect(late.ok ? "OK" : late.error.code).toBe("INVALID_STATE");
    expect(await db.ticketAttachment.count({ where: { requestId } })).toBe(1);
  });

  it("un adjunto sin ticket ni solicitud lo rechaza la base", async () => {
    const { requester } = await pendingRequest();
    await expect(
      db.ticketAttachment.create({
        data: {
          fileName: "x.txt",
          storagePath: "x",
          sha256: "x",
          sizeBytes: 1,
          mimeType: "text/plain",
          uploadedById: requester.id,
        },
      }),
    ).rejects.toThrow(/adjunto_duenio_ck/);
  });
});
