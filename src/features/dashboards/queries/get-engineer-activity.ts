// src/features/dashboards/queries/get-engineer-activity.ts
// Atenciones del último año de un ingeniero y del equipo que el usuario ve (AGENTS.md §6, decisión 2026-12-10).
// Quiénes entran lo decide scopeEngineerQuery (regla 7); sin montos (regla 12).
import type { Clock } from "@/domain/clock";
import type { SessionUser } from "@/server/authz/roles";
import { scopeEngineerQuery } from "@/server/authz/scope-engineer-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import type { AttentionActivity } from "../workload-types";
import { loadAttentionActivity } from "./load-attention-activity";
import { loadScopedEngineers } from "./load-scoped-engineers";

// POR QUÉ: null si el ingeniero no está en el alcance del usuario; la página ya responde 404 por el detalle.
export async function getEngineerActivity(
  user: SessionUser,
  engineerId: string,
  clock: Clock = systemClock,
): Promise<AttentionActivity | null> {
  const visible = await prisma.userProfile.findFirst({
    where: { AND: [scopeEngineerQuery(user), { userId: engineerId }] },
    select: { userId: true },
  });
  return visible ? loadAttentionActivity(user, [engineerId], clock) : null;
}

// Suma de las atenciones de los ingenieros del alcance, con el filtro de área del tablero.
export async function getTeamActivity(
  user: SessionUser,
  areaId: string | null,
  clock: Clock = systemClock,
): Promise<(AttentionActivity & { engineers: number }) | null> {
  const engineers = await loadScopedEngineers(user, areaId);
  if (engineers.length === 0) return null;
  const ids = engineers.map((e) => e.userId);
  const activity = await loadAttentionActivity(user, ids, clock);
  return { ...activity, engineers: ids.length };
}
