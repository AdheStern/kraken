// src/features/sales-control/queries/list-cv-page.ts
// Una página del listado de CV visibles para el usuario, ordenada por la columna elegida (AGENTS.md §2.9,
// regla 7). Primero filtra y ordena las claves de todos los CV del alcance por su última versión y después
// carga solo las filas de la página.
import { toPageWindow } from "@/domain/sales-control/cv-list-order";
import type { SessionUser } from "@/server/authz/roles";
import type { CvListParams } from "../schemas/cv-list-params";
import type { CvListPage } from "../types";
import { listSortedCvIds } from "./list-sorted-cv-ids";
import { loadCvRowsInOrder } from "./load-cv-rows-in-order";

export async function listCvPage(
  user: SessionUser,
  params: CvListParams,
): Promise<CvListPage> {
  const ids = await listSortedCvIds(user, params);
  const window = toPageWindow(ids.length, params.page, params.pageSize);
  return {
    rows: await loadCvRowsInOrder(
      user,
      params,
      ids.slice(window.start, window.end),
    ),
    total: ids.length,
    page: window.page,
    pageCount: window.pageCount,
    pageSize: params.pageSize,
    firstIndex: window.start + 1,
    lastIndex: window.end,
  };
}
