// src/features/sales-control/queries/list-sorted-cv-ids.ts
// Ids de todos los CV visibles que cumplen los filtros del listado, en el orden elegido (AGENTS.md §2.9, regla 7).
// Lo comparten la página del listado y su exportación a Excel, para que las dos traigan las mismas filas.
import { sortCvList } from "@/domain/sales-control/cv-list-order";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import type { CvListParams } from "../schemas/cv-list-params";
import { cvListWhere } from "./cv-list-where";

export type CvListSelection = Omit<CvListParams, "page" | "pageSize">;

export async function listSortedCvIds(
  user: SessionUser,
  params: CvListSelection,
): Promise<string[]> {
  // POR QUÉ: título, estado, venta y fecha son de la última versión y Prisma no ordena por ella; se ordena en
  // memoria sobre columnas livianas (decenas de miles de CV caben de sobra).
  const keys = await prisma.cv.findMany({
    where: cvListWhere(user, params),
    select: {
      id: true,
      year: true,
      number: true,
      city: { select: { code: true } },
      customer: { select: { name: true } },
      versions: {
        orderBy: { number: "desc" },
        take: 1,
        select: {
          title: true,
          status: true,
          totalSaleUsd: true,
          updatedAt: true,
          lines: params.areaId
            ? {
                where: { kind: "ITEM", areaId: params.areaId },
                take: 1,
                select: { id: true },
              }
            : false,
          sellers: params.sellerId
            ? { where: { userId: params.sellerId }, select: { userId: true } }
            : false,
        },
      },
    },
  });
  // REGLA: estado, área y vendedor se filtran por la última versión del CV (decisión 2026-11-16, AGENTS.md §5).
  const facts = keys.flatMap(({ versions: [latest], ...cv }) =>
    latest &&
    (!params.status || latest.status === params.status) &&
    (!params.areaId || latest.lines.length > 0) &&
    (!params.sellerId || latest.sellers.length > 0)
      ? [
          {
            id: cv.id,
            year: cv.year,
            number: cv.number,
            cityCode: cv.city.code,
            customerName: cv.customer.name,
            title: latest.title,
            status: latest.status,
            totalSaleUsd: latest.totalSaleUsd.toFixed(2),
            updatedAt: latest.updatedAt,
          },
        ]
      : [],
  );
  return sortCvList(facts, params.sort).map((fact) => fact.id);
}
