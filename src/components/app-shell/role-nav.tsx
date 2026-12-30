// src/components/app-shell/role-nav.tsx
// Navegación según el rol: Tableros, Tickets, Solicitar un ticket, Bolsas de horas, Inventario y Docs. de proyectos para quien los ve (§2.6, §2.9, §2.10) y Aprobaciones solo para quien aprueba,
// con el número de pendientes (solicitudes de ticket, ajustes de inventario, aprobaciones).
// Va dentro de un <Suspense> porque lee la sesión.
import { visibleBoards } from "@/features/dashboards/queries/load-dashboard-context";
import { countPendingAdjustments } from "@/features/inventory/queries/count-pending-adjustments";
import { listPendingApprovals } from "@/features/sales-control/queries/list-pending-approvals";
import { countPendingTicketRequests } from "@/features/tickets/queries/count-pending-ticket-requests";
import { canOpenAdmin } from "@/server/authz/admin-permissions";
import { canRequestAssets } from "@/server/authz/asset-permissions";
import { canBrowseContacts } from "@/server/authz/contact-permissions";
import { canApproveCvs, canListCvs } from "@/server/authz/cv-permissions";
import { canUseDocumentation } from "@/server/authz/documentation-permissions";
import { canSeeHourBags } from "@/server/authz/hour-bag-permissions";
import { canSeeInventory } from "@/server/authz/inventory-permissions";
import { canSeeCustomerBags } from "@/server/authz/scope-customer-hour-bag-query";
import { canSeeTickets } from "@/server/authz/ticket-permissions";
import {
  canCustomerRequestWork,
  canRequestTicket,
} from "@/server/authz/ticket-request-permissions";
import { requireUser } from "@/server/session";
import { AppNav } from "./app-nav";
import { BASE_NAV, type NavEntry } from "./nav-entries";

export async function RoleNav() {
  const user = await requireUser();
  // REGLA: la cuenta de un cliente ve solo su Inicio y sus Tickets, y lo que su empresa le habilite (§2.11).
  if (user.customer)
    return (
      <AppNav
        entries={[
          { key: "clienteInicio" },
          { key: "clienteTickets" },
          ...(canSeeCustomerBags(user)
            ? [{ key: "clienteBolsas" as const }]
            : []),
          ...(canCustomerRequestWork(user)
            ? [{ key: "clienteSolicitudes" as const }]
            : []),
        ]}
      />
    );
  const entries: NavEntry[] = [...BASE_NAV];
  // POR QUÉ: los tableros van junto a Inicio; es lo primero que abre un gerente.
  if (visibleBoards(user).length > 0) entries.splice(1, 0, { key: "tableros" });
  if (canListCvs(user)) entries.push({ key: "cv" });
  if (canSeeTickets(user))
    entries.push({
      key: "tickets",
      badge: await countPendingTicketRequests(user),
    });
  if (canRequestTicket(user)) entries.push({ key: "solicitudes" });
  if (canSeeHourBags(user)) entries.push({ key: "horas" });
  if (canSeeInventory(user))
    entries.push({
      key: "inventario",
      badge: await countPendingAdjustments(user),
    });
  if (canRequestAssets(user)) entries.push({ key: "activos" });
  if (canUseDocumentation(user)) entries.push({ key: "documentacion" });
  if (canBrowseContacts(user)) entries.push({ key: "contactos" });
  if (canApproveCvs(user)) {
    const pending = await listPendingApprovals(user);
    entries.push({ key: "aprobaciones", badge: pending.length });
  }
  if (canOpenAdmin(user)) entries.push({ key: "admin" });
  return <AppNav entries={entries} />;
}
