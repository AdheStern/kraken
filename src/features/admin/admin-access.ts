// src/features/admin/admin-access.ts
// Traduce el nivel de acceso de una sección (sistema, comercial o soporte) al permiso del usuario (§2.9).
import {
  canManageCommercialCatalogs,
  canManageSystem,
} from "@/server/authz/admin-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { canManageAnyTicketTemplate } from "@/server/authz/ticket-template-permissions";
import type { AdminAccess } from "./admin-sections";

const CHECKS: Record<AdminAccess, (user: SessionUser) => boolean> = {
  system: canManageSystem,
  commercial: canManageCommercialCatalogs,
  support: canManageAnyTicketTemplate,
};

export function canManageAdminAccess(
  user: SessionUser,
  access: AdminAccess,
): boolean {
  return CHECKS[access](user);
}
