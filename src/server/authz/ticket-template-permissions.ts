// src/server/authz/ticket-template-permissions.ts
// Quién gestiona las plantillas de ticket en Administración (AGENTS.md §2.6, §2.9; decisión 2026-12-09) y cuáles ve.
import type { Prisma } from "@/generated/prisma/client";
import { hasRole, type SessionUser } from "./roles";
import { ticketAreasManagedBy } from "./ticket-permissions";

// POR QUÉ: áreas de las plantillas que el usuario gestiona; null = todas (GG y administrador del sistema).
export function templateAreasManagedBy(user: SessionUser): string[] | null {
  if (hasRole(user, "ADMIN_SISTEMA")) return null;
  return ticketAreasManagedBy(user);
}

// REGLA: el coordinador y el gerente gestionan las plantillas de sus áreas; el GG y el administrador del sistema,
// todas. Son quienes conocen los trabajos que se repiten (decisión 2026-12-09).
export function canManageTicketTemplates(
  user: SessionUser,
  template: { areaId: string },
): boolean {
  const managed = templateAreasManagedBy(user);
  return managed === null || managed.includes(template.areaId);
}

export function canManageAnyTicketTemplate(user: SessionUser): boolean {
  const managed = templateAreasManagedBy(user);
  return managed === null || managed.length > 0;
}

// REGLA: todo listado de plantillas pasa por este filtro (regla 7).
export function scopeTicketTemplateQuery(
  user: SessionUser,
): Prisma.TicketTemplateWhereInput {
  const managed = templateAreasManagedBy(user);
  return managed === null ? {} : { areaId: { in: managed } };
}
