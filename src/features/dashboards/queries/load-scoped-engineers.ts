// src/features/dashboards/queries/load-scoped-engineers.ts
// Ingenieros activos que el usuario ve en los tableros (scopeEngineerQuery, regla 7), con el filtro de área si lo
// hay; los usan las atenciones del equipo y la carga de la semana (AGENTS.md §6).
import type { SessionUser } from "@/server/authz/roles";
import { scopeEngineerQuery } from "@/server/authz/scope-engineer-query";
import { prisma } from "@/server/db";

export async function loadScopedEngineers(
  user: SessionUser,
  areaId: string | null,
): Promise<{ userId: string; name: string }[]> {
  const rows = await prisma.userProfile.findMany({
    where: {
      AND: [
        scopeEngineerQuery(user),
        { isActive: true },
        areaId
          ? { roles: { some: { role: { code: "INGENIERO" }, areaId } } }
          : {},
      ],
    },
    select: { userId: true, user: { select: { name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  return rows.map((r) => ({ userId: r.userId, name: r.user.name }));
}
