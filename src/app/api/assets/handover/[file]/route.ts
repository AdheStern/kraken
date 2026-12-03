// src/app/api/assets/handover/[file]/route.ts
// Descarga el acta de entrega de un equipo (/api/assets/handover/{operationId}.pdf), con authz y rastro de la
// descarga (AGENTS.md §2.12, §7, ADR-14). Sin costos.
import { z } from "zod";
import { getAssetHandover } from "@/features/assets/queries/get-asset-handover";
import { recordAccess } from "@/server/audit/record-access";
import { attachmentDisposition } from "@/server/files/attachment-disposition";
import { buildReceiptPdf } from "@/server/inventory/receipt-pdf";
import { getSessionUser } from "@/server/session";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/assets/handover/[file]">,
) {
  const { file } = await ctx.params;
  const user = await getSessionUser();
  if (!user)
    return new Response("Tu sesión expiró. Vuelve a iniciar sesión.", {
      status: 401,
    });
  const id = file.replace(/\.pdf$/, "");
  // TRAMPA: un acta fuera del alcance responde 404, igual que una inexistente, para no revelar que existe.
  const handover =
    file.endsWith(".pdf") && z.uuid().safeParse(id).success
      ? await getAssetHandover(user, id)
      : null;
  if (!handover)
    return new Response("No encontramos esa acta.", { status: 404 });
  await recordAccess({
    actorId: user.id,
    entity: "activos.operacion",
    entityId: id,
    action: "DESCARGAR",
  });
  const pdf = await buildReceiptPdf(handover);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": attachmentDisposition(
        `Acta de entrega ${handover.number}.pdf`,
      ),
      "cache-control": "private, no-store",
    },
  });
}
