// src/features/sales-control/queries/load-cv-rows-in-order.ts
// Filas del listado de CV para unos ids ya elegidos, en ese mismo orden y siempre dentro del alcance del usuario
// (AGENTS.md §2.9, regla 7).
import type { SessionUser } from "@/server/authz/roles";
import type { CvListRow } from "../types";
import { type CvListFilters, cvListWhere } from "./cv-list-where";
import { loadCvListRows } from "./load-cv-list-rows";

export async function loadCvRowsInOrder(
  user: SessionUser,
  filters: CvListFilters,
  ids: string[],
): Promise<CvListRow[]> {
  if (ids.length === 0) return [];
  const rows = await loadCvListRows(user, {
    where: { AND: [cvListWhere(user, filters), { id: { in: ids } }] },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
