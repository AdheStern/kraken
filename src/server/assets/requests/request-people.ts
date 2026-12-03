// src/server/assets/requests/request-people.ts
// Personas de una solicitud de activo (AGENTS.md §2.12): las áreas del beneficiario, quiénes la deciden (gerentes de
// esas áreas o, sin ninguno activo, el GG) y TI, que la atiende.
import type { Tx } from "@/server/db";

export async function beneficiaryAreaIds(
  tx: Tx,
  userId: string,
): Promise<string[]> {
  const roles = await tx.userRole.findMany({
    where: { userId, areaId: { not: null } },
    select: { areaId: true },
  });
  return [...new Set(roles.flatMap((r) => (r.areaId ? [r.areaId] : [])))];
}

export async function requestDeciderIds(
  tx: Tx,
  areaIds: string[],
): Promise<string[]> {
  const managers = await activeWithRole(tx, "GERENTE_AREA", areaIds);
  return managers.length > 0 ? managers : activeWithRole(tx, "GERENTE_GENERAL");
}

export function itStaffIds(tx: Tx): Promise<string[]> {
  return activeWithRole(tx, "TI_ACTIVOS");
}

async function activeWithRole(
  tx: Tx,
  code: "GERENTE_AREA" | "GERENTE_GENERAL" | "TI_ACTIVOS",
  areaIds?: string[],
): Promise<string[]> {
  const rows = await tx.userRole.findMany({
    where: {
      role: { code },
      ...(areaIds ? { areaId: { in: areaIds } } : {}),
      user: { isActive: true },
    },
    select: { userId: true },
  });
  return [...new Set(rows.map((r) => r.userId))];
}
