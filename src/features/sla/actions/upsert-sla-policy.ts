// src/features/sla/actions/upsert-sla-policy.ts
// Guarda la política de SLA de una modalidad y prioridad, general o de un cliente (AGENTS.md §2.7, decisión
// 2026-12-12); rige para los recálculos desde ahora, también en los tickets abiertos.
"use server";

import Decimal from "decimal.js";
import { toBagMinutes } from "@/domain/hours/to-bag-minutes";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import {
  canManageCustomerSla,
  canManageGeneralSla,
} from "@/server/authz/sla-permissions";
import { runUserAction } from "@/server/run-user-action";
import {
  type SlaPolicyInput,
  slaPolicySchema,
} from "../schemas/sla-policy-schema";

export async function upsertSlaPolicy(
  input: SlaPolicyInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = slaPolicySchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { customerId, modality, priority, isActive } = parsed.data;
  const firstResponseMinutes = toBagMinutes(
    new Decimal(parsed.data.firstResponseHours),
  );
  const resolutionMinutes = toBagMinutes(
    new Decimal(parsed.data.resolutionHours),
  );
  if (!firstResponseMinutes || !resolutionMinutes)
    return actionError(
      "VALIDATION",
      "Las horas deben ser mayores que 0 y dar minutos enteros.",
    );
  if (resolutionMinutes < firstResponseMinutes)
    return actionError(
      "VALIDATION",
      "La resolución no puede ser menor que la primera respuesta.",
    );
  return runUserAction("upsertSlaPolicy", async (tx, user) => {
    if (customerId ? !canManageCustomerSla(user) : !canManageGeneralSla(user))
      return actionError(
        "FORBIDDEN",
        customerId
          ? "El SLA de un cliente lo editan el GG, los gerentes de área y el administrador del sistema."
          : "Solo el administrador del sistema edita los SLA generales.",
      );
    if (customerId && !(await tx.customer.count({ where: { id: customerId } })))
      return actionError("NOT_FOUND", "El cliente ya no existe.");
    const key = { customerId, modality, priority };
    const values = { firstResponseMinutes, resolutionMinutes, isActive };
    // TRAMPA: la clave única tiene cliente_id nulo en la general; Prisma no la acepta en un upsert.
    const found = await tx.slaPolicy.findFirst({
      where: key,
      select: { id: true, ...SELECT_VALUES },
    });
    const saved = found
      ? await tx.slaPolicy.update({
          where: { id: found.id },
          data: values,
          select: { id: true },
        })
      : await tx.slaPolicy.create({
          data: { ...key, ...values },
          select: { id: true },
        });
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.sla_politica",
      entityId: saved.id,
      action: "GUARDAR",
      before: found ?? undefined,
      after: { ...key, ...values },
    });
    return actionOk(saved);
  });
}

const SELECT_VALUES = {
  firstResponseMinutes: true,
  resolutionMinutes: true,
  isActive: true,
} as const;
