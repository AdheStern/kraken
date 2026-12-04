// src/app/api/tickets/export.xlsx/route.ts
// Descarga en Excel la lista de tickets con los filtros y el orden de la pantalla; con «proyecto», los de ese
// proyecto. Quien ve tickets exporta solo los que ve (regla 7); queda en la auditoría de accesos (ADR-14).
import type { NextRequest } from "next/server";
import { z } from "zod";
import { ticketsSheet } from "@/features/tickets/export/tickets-sheet";
import { listTicketsForExport } from "@/features/tickets/queries/list-tickets-for-export";
import { parseTicketListParams } from "@/features/tickets/schemas/ticket-list-params";
import { recordAccess } from "@/server/audit/record-access";
import { canSeeTickets } from "@/server/authz/ticket-permissions";
import { sheetsToXlsx } from "@/server/dashboards/sheets-to-xlsx";
import { attachmentDisposition } from "@/server/files/attachment-disposition";
import { getSessionUser } from "@/server/session";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user)
    return new Response("Tu sesión expiró. Vuelve a iniciar sesión.", {
      status: 401,
    });
  // TRAMPA: sin permiso responde 404, para no revelar que existe.
  if (!canSeeTickets(user))
    return new Response("No encontrado.", { status: 404 });
  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const params = parseTicketListParams(raw);
  const projectId = z.uuid().safeParse(raw.proyecto).data;
  const tickets = await listTicketsForExport(user, params, projectId);
  await recordAccess({
    actorId: user.id,
    entity: "tickets.ticket",
    entityId: projectId ?? "lista",
    action: "EXPORTAR",
    detail: { filas: tickets.length, filtros: raw },
  });
  const file = await sheetsToXlsx("Tickets", [ticketsSheet(tickets)]);
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": XLSX_TYPE,
      "content-disposition": attachmentDisposition("Tickets.xlsx"),
      "cache-control": "private, no-store",
    },
  });
}
