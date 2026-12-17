// src/app/api/cv/[versionId]/export.xlsx/route.ts
// Descarga una versión de CV en la plantilla oficial PA-PR-03-RE-01, con authz (AGENTS.md §2.9 y §7).
// Con ?retenciones=1 suma GROSS UP y RET DIMA, que por defecto no salen (decisión 2026-11-25).

import type { NextRequest } from "next/server";
import { z } from "zod";
import { toCvExportFileName } from "@/domain/sales-control/cv-export-file-name";
import { getCvExportData } from "@/features/sales-control/queries/get-cv-export-data";
import { recordAccess } from "@/server/audit/record-access";
import { canExportCvVersion } from "@/server/authz/cv-permissions";
import { scopeCvQuery } from "@/server/authz/scope-cv-query";
import { prisma } from "@/server/db";
import { attachmentDisposition } from "@/server/files/attachment-disposition";
import { loadCvAccess } from "@/server/sales-control/cv-access";
import { exportCvToXlsx } from "@/server/sales-control/export/excel-cv-exporter";
import { getSessionUser } from "@/server/session";

const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/cv/[versionId]/export.xlsx">,
) {
  const { versionId } = await ctx.params;
  const user = await getSessionUser();
  if (!user)
    return new Response("Tu sesión expiró. Vuelve a iniciar sesión.", {
      status: 401,
    });

  // TRAMPA: una versión fuera del alcance responde 404, igual que una inexistente, para no revelar que existe;
  // un id que no es uuid, también (la consulta fallaría con un 500).
  const version = !z.uuid().safeParse(versionId).success
    ? null
    : await prisma.cvVersion.findFirst({
        where: { id: versionId, cv: scopeCvQuery(user) },
        select: {
          cvId: true,
          status: true,
          cv: {
            select: { customer: { select: { name: true, acronym: true } } },
          },
        },
      });
  const access = version ? await loadCvAccess(version.cvId, versionId) : null;
  if (!version || !access)
    return new Response("No encontramos ese CV.", { status: 404 });
  if (!canExportCvVersion(user, access)) {
    return new Response("No tienes permiso para exportar esta versión.", {
      status: 403,
    });
  }

  const data = await getCvExportData(versionId);
  if (!data) return new Response("No encontramos ese CV.", { status: 404 });
  await recordAccess({
    actorId: user.id,
    entity: "cv.version",
    entityId: versionId,
    action: "EXPORTAR",
  });
  const file = await exportCvToXlsx(data, {
    withWithholdings: request.nextUrl.searchParams.get("retenciones") === "1",
  });
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": XLSX_TYPE,
      "content-disposition": attachmentDisposition(
        toCvExportFileName({
          versionLabel: data.versionLabel,
          acronym: version.cv.customer.acronym,
          customerName: version.cv.customer.name,
          title: data.title,
        }),
      ),
      "cache-control": "private, no-store",
    },
  });
}
