// src/app/api/cv/export.xlsx/route.ts
// Descarga el Excel consolidado del listado de CV con los filtros y el orden de la pantalla. Cada quien exporta
// solo los CV que ve (regla 7), sin costos ajenos (regla 12); queda en la auditoría de accesos (ADR-14).
import type { NextRequest } from "next/server";
import { cvListSheet } from "@/features/sales-control/export/cv-list-sheet";
import { listCvsForExport } from "@/features/sales-control/queries/list-cvs-for-export";
import { parseCvListParams } from "@/features/sales-control/schemas/cv-list-params";
import { recordAccess } from "@/server/audit/record-access";
import { canListCvs } from "@/server/authz/cv-permissions";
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
  if (!canListCvs(user)) return new Response("No encontrado.", { status: 404 });
  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const cvs = await listCvsForExport(user, parseCvListParams(raw));
  await recordAccess({
    actorId: user.id,
    entity: "cv.cv",
    entityId: "lista",
    action: "EXPORTAR",
    detail: { filas: cvs.length, filtros: raw },
  });
  const file = await sheetsToXlsx("Controles de Venta", [cvListSheet(cvs)]);
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": XLSX_TYPE,
      "content-disposition": attachmentDisposition("Controles de Venta.xlsx"),
      "cache-control": "private, no-store",
    },
  });
}
