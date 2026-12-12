// src/app/api/customers/[id]/sla-report.xlsx/route.ts
// Descarga el informe mensual de SLA de un cliente (`?mes=aaaa-mm`, por defecto el mes en curso): sus tickets
// resueltos en el mes que quien descarga ve (regla 7), con cada SLA y su motivo (AGENTS.md §2.7, decisión
// 2026-12-12). Queda en la auditoría de accesos (ADR-14).
import type { NextRequest } from "next/server";
import { z } from "zod";
import { currentPeriodRef } from "@/domain/dashboards/period";
import { customerSlaReportSheets } from "@/features/sla/export/customer-sla-report-sheets";
import { getCustomerSlaReport } from "@/features/sla/queries/get-customer-sla-report";
import { recordAccess } from "@/server/audit/record-access";
import { canSeeTickets } from "@/server/authz/ticket-permissions";
import { systemClock } from "@/server/clock";
import { sheetsToXlsx } from "@/server/dashboards/sheets-to-xlsx";
import { attachmentDisposition } from "@/server/files/attachment-disposition";
import { getSessionUser } from "@/server/session";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user)
    return new Response("Tu sesión expiró. Vuelve a iniciar sesión.", {
      status: 401,
    });
  const id = z.uuid().safeParse((await params).id).data;
  // TRAMPA: sin permiso responde 404, para no revelar que existe.
  if (!id || !canSeeTickets(user))
    return new Response("No encontrado.", { status: 404 });
  const report = await getCustomerSlaReport(user, id, toMonth(request));
  if (!report) return new Response("No encontrado.", { status: 404 });
  await recordAccess({
    actorId: user.id,
    entity: "core.cliente",
    entityId: id,
    action: "EXPORTAR",
    detail: {
      informe: "SLA",
      mes: report.period.months[0],
      filas: report.rows.length,
    },
  });
  const title = `SLA ${report.customerName} ${report.period.months[0]}`;
  const file = await sheetsToXlsx(title, customerSlaReportSheets(report));
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": XLSX_TYPE,
      "content-disposition": attachmentDisposition(`${title}.xlsx`),
      "cache-control": "private, no-store",
    },
  });
}

function toMonth(request: NextRequest): { year: number; month: number } {
  const raw = monthSchema.safeParse(
    request.nextUrl.searchParams.get("mes"),
  ).data;
  if (raw) {
    const [year, month] = raw.split("-").map(Number);
    return { year, month };
  }
  const now = currentPeriodRef("MES", systemClock);
  return { year: now.year, month: now.index };
}
