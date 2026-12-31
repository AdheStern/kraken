// src/features/inventory/actions/find-dispatch-ticket.ts
// Busca por número el ticket abierto al que el POS despacha materiales (AGENTS.md §2.8): solo número, título y
// cliente. LIMITACIÓN: Almacén no ve tickets (§2.9); esta búsqueda puntual no lista ni muestra su contenido.
"use server";

import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { canOperateInventory } from "@/server/authz/inventory-permissions";
import { runUserAction } from "@/server/run-user-action";
import type { DispatchTicket } from "../types";

// POR QUÉ: también acepta el número de antes de la nomenclatura, que sigue en correos y comprobantes (§2.6).
const codeSchema = z
  .string()
  .trim()
  .min(1, "Escribe el código del ticket.")
  .max(40, "Escribe el código del ticket.")
  .transform((text) => text.replace(/^#/, ""));

export async function findDispatchTicket(
  input: string,
): Promise<ActionResult<DispatchTicket>> {
  return runUserAction("findDispatchTicket", async (tx, user) => {
    if (!canOperateInventory(user))
      return actionError(
        "FORBIDDEN",
        "Solo quien opera inventario despacha a tickets.",
      );
    const parsed = codeSchema.safeParse(input);
    if (!parsed.success)
      return actionError("VALIDATION", parsed.error.issues[0].message);
    const ticket = await tx.ticket.findFirst({
      where: /^\d{1,9}$/.test(parsed.data)
        ? { previousNumber: Number(parsed.data) }
        : { code: { equals: parsed.data, mode: "insensitive" } },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        customer: { select: { name: true } },
      },
    });
    if (!ticket || ticket.status === "CERRADO" || ticket.status === "CANCELADO")
      return actionError(
        "NOT_FOUND",
        `No hay un ticket abierto con el código ${parsed.data}.`,
      );
    return actionOk({
      id: ticket.id,
      code: ticket.code,
      title: ticket.title,
      customerName: ticket.customer.name,
    });
  });
}
