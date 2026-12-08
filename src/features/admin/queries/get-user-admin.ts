// src/features/admin/queries/get-user-admin.ts
// Un usuario para su ficha de administración (perfil, estado, roles) y los catálogos para asignarle roles.
// LIMITACIÓN: sin alcance por usuario; la página solo se abre con canManageSystem.
import { prisma } from "@/server/db";
import { listTwoFactorDevices } from "@/server/security/second-factor/list-devices";
import { ROLE_AREA_RULES } from "../role-area-rules";
import type {
  CustomerDeviceView,
  UserAdminDetail,
  UserAdminOptions,
} from "../types";
import { toRoleView, USER_ROLE_SELECT } from "./list-users";

const DATE = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function getUserAdmin(
  userId: string,
  viewerId: string,
): Promise<UserAdminDetail | null> {
  const p = await prisma.userProfile.findUnique({
    where: { userId },
    select: {
      userId: true,
      isActive: true,
      cityId: true,
      jobTitle: true,
      user: {
        select: {
          name: true,
          email: true,
          image: true,
          twoFactorEnabled: true,
        },
      },
      city: { select: { code: true } },
      roles: { select: USER_ROLE_SELECT, orderBy: { createdAt: "asc" } },
      customer: {
        select: {
          name: true,
          portalSeesBags: true,
          portalRequests: true,
          portalComments: true,
        },
      },
    },
  });
  if (!p) return null;
  const isCustomer = p.roles.some((r) => r.role.code === "CLIENTE");
  const devices = isCustomer ? await listCustomerDevices(userId) : [];
  return {
    id: p.userId,
    name: p.user.name,
    email: p.user.email,
    image: p.user.image,
    city: p.city?.code ?? null,
    cityId: p.cityId,
    jobTitle: p.jobTitle,
    isActive: p.isActive,
    isSelf: p.userId === viewerId,
    roles: p.roles.map(toRoleView),
    customerName: p.customer?.name ?? null,
    customerAccount:
      isCustomer && p.customer
        ? {
            customerName: p.customer.name,
            seesBags: p.customer.portalSeesBags,
            requestsWork: p.customer.portalRequests,
            comments: p.customer.portalComments,
            hasSecondFactor: p.user.twoFactorEnabled === true,
            devices,
          }
        : null,
  };
}

export async function getUserAdminOptions(): Promise<UserAdminOptions> {
  const active = {
    where: { isActive: true },
    orderBy: { code: "asc" as const },
  };
  const [roles, areas, cities] = await Promise.all([
    prisma.role.findMany({
      where: { code: { not: "CLIENTE" } },
      orderBy: { name: "asc" },
    }),
    prisma.area.findMany(active),
    prisma.city.findMany(active),
  ]);
  return {
    roles: roles.map((r) => ({
      code: r.code,
      name: r.name,
      areaRule: ROLE_AREA_RULES[r.code],
    })),
    areas: areas.map((a) => ({ id: a.id, label: `${a.code} · ${a.name}` })),
    cities: cities.map((c) => ({ id: c.id, label: c.name })),
  };
}

async function listCustomerDevices(
  userId: string,
): Promise<CustomerDeviceView[]> {
  const rows = await listTwoFactorDevices(prisma, userId);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    addedOn: DATE.format(row.createdAt),
    lastUsed: row.lastUsedAt ? DATE.format(row.lastUsedAt) : null,
  }));
}
