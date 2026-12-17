// src/app/api/tickets/attachments/[id]/route.ts
// Descarga de un adjunto de ticket con authz: solo si el ticket es visible para el usuario, también para la cuenta
// de un cliente en los de su empresa si el adjunto no es interno, o si ve la solicitud de la que nació el adjunto
// (AGENTS.md §7, §2.6, §2.9, §2.11).

import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAccess } from "@/server/audit/record-access";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { scopeTicketRequestQuery } from "@/server/authz/scope-ticket-request-query";
import { prisma } from "@/server/db";
import { attachmentDisposition } from "@/server/files/attachment-disposition";
import { safeContentType } from "@/server/files/safe-content-type";
import { selectFileStore } from "@/server/files/select-file-store";
import { log } from "@/server/log";
import { getSessionUser } from "@/server/session";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/tickets/attachments/[id]">,
) {
  const user = await getSessionUser();
  if (!user)
    return new NextResponse("Inicia sesión para descargar.", { status: 401 });
  const { id } = await params;
  // TRAMPA: un id que no es uuid haría fallar la consulta con un 500 en vez de un 404.
  if (!z.uuid().safeParse(id).success)
    return new NextResponse("No encontrado.", { status: 404 });
  const attachment = await prisma.ticketAttachment.findFirst({
    where: {
      id,
      OR: [
        { ticket: scopeTicketQuery(user) },
        { isPublic: true, ticket: scopeCustomerTicketQuery(user) },
        // POR QUÉ: el cliente solo ve sus propias solicitudes, cuyos adjuntos subió él y son públicos.
        { request: scopeTicketRequestQuery(user) },
      ],
    },
    select: { fileName: true, mimeType: true, storagePath: true },
  });
  const store = selectFileStore();
  if (!attachment || !store)
    return new NextResponse("No encontrado.", { status: 404 });
  await recordAccess({
    actorId: user.id,
    entity: "tickets.adjunto",
    entityId: id,
    action: "DESCARGAR",
  });
  try {
    const data = await store.get(attachment.storagePath);
    return new NextResponse(Buffer.from(data), {
      headers: {
        "content-type": safeContentType(attachment.mimeType),
        "content-disposition": attachmentDisposition(attachment.fileName),
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
        // POR QUÉ: si el navegador igual lo abre, no ejecuta scripts ni accede a nuestro origen.
        "content-security-policy": "sandbox",
      },
    });
  } catch (error) {
    log("error", "descarga de adjunto falló", { id, error: String(error) });
    return new NextResponse(
      "El almacén de archivos no respondió. Intenta en unos minutos.",
      { status: 502 },
    );
  }
}
