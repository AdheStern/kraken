// src/features/admin/queries/list-users.ts
// Usuarios con sus roles y ciudad, con búsqueda por nombre o correo, separados en cuentas de DIMA y cuentas de
// clientes del portal (§2.11); los dados de baja van al final.
// LIMITACIÓN: sin alcance por usuario; la página solo se abre con canManageSystem.

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import type { UserKind, UserRoleView, UserRow } from "../types";

const LIMIT = 300;

export const USER_ROLE_SELECT = {
  id: true,
  source: true,
  areaId: true,
  role: { select: { code: true, name: true } },
  area: { select: { code: true } },
} as const;

type RoleRecord = {
  id: string;
  source: "ENTRA" | "MANUAL";
  areaId: string | null;
  role: { code: string; name: string };
  area: { code: string } | null;
};

export function toRoleView(r: RoleRecord): UserRoleView {
  return {
    id: r.id,
    role: r.role.code,
    roleName: r.role.name,
    areaId: r.areaId,
    areaCode: r.area?.code ?? null,
    source: r.source,
  };
}

export async function listUsers(
  search: string,
  kind: UserKind,
): Promise<UserRow[]> {
  const q = search.trim();
  const profiles = await prisma.userProfile.findMany({
    where: {
      ...kindFilter(kind),
      ...(q
        ? {
            user: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    },
    orderBy: [{ isActive: "desc" }, { user: { name: "asc" } }],
    take: LIMIT,
    select: {
      userId: true,
      isActive: true,
      user: { select: { name: true, email: true, image: true } },
      city: { select: { code: true } },
      customer: { select: { name: true } },
      roles: { select: USER_ROLE_SELECT, orderBy: { createdAt: "asc" } },
    },
  });
  return profiles.map((p) => ({
    id: p.userId,
    name: p.user.name,
    email: p.user.email,
    image: p.user.image,
    city: p.city?.code ?? null,
    isActive: p.isActive,
    roles: p.roles.map(toRoleView),
    customerName: p.customer?.name ?? null,
  }));
}

export async function countUsersByKind(): Promise<Record<UserKind, number>> {
  const [dima, clientes] = await Promise.all([
    prisma.userProfile.count({ where: kindFilter("dima") }),
    prisma.userProfile.count({ where: kindFilter("clientes") }),
  ]);
  return { dima, clientes };
}

// POR QUÉ: la cuenta de un cliente es la única con empresa en el perfil (§2.11).
function kindFilter(kind: UserKind): Prisma.UserProfileWhereInput {
  return { customerId: kind === "clientes" ? { not: null } : null };
}
