// src/features/admin/actions/find-contact-duplicates.ts
// Antes de crear un contacto: ¿ya existe esa persona, en este cliente o en otro? (decisión 2026-11-06). Si existe
// fuera de lo que ve quien crea, solo se avisa que existe, sin sus datos (decisión 2026-11-30).
"use server";

import { z } from "zod";
import {
  type ContactMatch,
  findContactMatches,
} from "@/domain/customers/contact-matching";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { canCreateContacts } from "@/server/authz/contact-permissions";
import { guardCustomers } from "../customer-guard";
import { findContactCandidates } from "../queries/find-contact-candidates";
import { hasHiddenContactMatch } from "../queries/has-hidden-contact-match";

export type ContactDuplicates = {
  matches: ContactMatch[];
  // Hay un contacto con el mismo correo o teléfono que quien crea no ve.
  hiddenMatch: boolean;
};

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  // Todos los correos y teléfonos escritos (listas, decisión 2026-12-01).
  emails: z.array(z.string().trim().max(160)).max(10),
  phones: z.array(z.string().trim().max(40)).max(10),
});

export async function findContactDuplicates(
  input: z.input<typeof schema>,
): Promise<ActionResult<ContactDuplicates>> {
  const { user, denied } = await guardCustomers(
    canCreateContacts,
    "crear contactos",
  );
  if (denied) return denied;
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError(
      "VALIDATION",
      "Escribe al menos el nombre del contacto.",
    );
  try {
    const [candidates, hiddenMatch] = await Promise.all([
      findContactCandidates(user, parsed.data),
      hasHiddenContactMatch(user, parsed.data),
    ]);
    return actionOk({
      matches: findContactMatches(parsed.data, candidates),
      hiddenMatch,
    });
  } catch (error) {
    return toActionError(error, "findContactDuplicates");
  }
}
