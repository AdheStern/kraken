// src/features/sales-control/queries/list-cvs-for-export.ts
// CV del listado para el Excel consolidado: los mismos filtros, orden y alcance de la pantalla, sin paginar
// (AGENTS.md §5, regla 7). El costo sale solo en los CV cuyos costos ve el usuario (regla 12).
import type { SessionUser } from "@/server/authz/roles";
import type { CvListRow } from "../types";
import { type CvListSelection, listSortedCvIds } from "./list-sorted-cv-ids";
import { loadCvRowsInOrder } from "./load-cv-rows-in-order";

// LIMITACIÓN: tope de seguridad; son cientos de CV al año (AGENTS.md §3).
export const MAX_EXPORT_CVS = 5000;

export async function listCvsForExport(
  user: SessionUser,
  params: CvListSelection,
): Promise<CvListRow[]> {
  const ids = await listSortedCvIds(user, params);
  return loadCvRowsInOrder(user, params, ids.slice(0, MAX_EXPORT_CVS));
}
