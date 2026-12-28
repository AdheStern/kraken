// src/features/admin/components/use-contact-save.ts
// Guardar un contacto con el aviso de duplicados (decisión 2026-11-06): al crear se busca primero si la persona ya
// existe; si existe se elige usarla (agregarle el puesto aquí, sin cerrar los otros, o transferirla) o crear otra
// persona. Transferir es de quien gestiona contactos (§2.9, decisión 2026-11-16). Si existe fuera de sus áreas solo
// se avisa, sin sus datos (decisión 2026-11-30).
"use client";

import { useState } from "react";
import {
  type CompanyRef,
  isSameCompany,
} from "@/domain/customers/contact-company";
import type { ContactMatch } from "@/domain/customers/contact-matching";
import type { ActionResult } from "@/lib/action-result";
import { findContactDuplicates } from "../actions/find-contact-duplicates";
import { transferCustomerContact } from "../actions/transfer-customer-contact";
import { upsertCustomerContact } from "../actions/upsert-customer-contact";
import { companyInput } from "../contact-company-href";
import { filledValues } from "../contact-point-drafts";
import type { ContactPointInput } from "../schemas/contact-points-schema";
import { useAdminAction } from "./use-admin-action";

export type ContactForm = {
  name: string;
  position: string;
  // Listas de correos y teléfonos del puesto (decisión 2026-12-01).
  emails: ContactPointInput[];
  phones: ContactPointInput[];
  municipalityId: string | null;
  branchId: string | null;
  areaIds: string[];
  userIds: string[];
  // Solo al editar: otros puestos de la persona que reciben su correo y teléfono.
  syncContactIds: string[];
};

type Options = {
  company: CompanyRef;
  contactId: string | null;
  canTransfer: boolean;
  onDone: (contactId: string) => void;
};

export function useContactSave({
  company,
  contactId,
  canTransfer,
  onDone,
}: Options) {
  const { isPending, error, run } = useAdminAction();
  // null = aún no se buscó; [] = se buscó y se eligió crear otra persona.
  const [matches, setMatches] = useState<ContactMatch[] | null>(null);
  const [hiddenMatch, setHiddenMatch] = useState(false);

  async function submit(action: () => Promise<ActionResult<{ id: string }>>) {
    const saved: { id?: string } = {};
    await run(async () => {
      const result = await action();
      if (result.ok) saved.id = result.data.id;
      return result;
    });
    if (!saved.id) return;
    setMatches(null);
    setHiddenMatch(false);
    onDone(saved.id);
  }

  async function save(form: ContactForm) {
    if (!contactId && matches === null) {
      const found = await findContactDuplicates({
        name: form.name,
        emails: filledValues(form.emails),
        phones: filledValues(form.phones),
      });
      if (
        found.ok &&
        (found.data.matches.length > 0 || found.data.hiddenMatch)
      ) {
        setHiddenMatch(found.data.hiddenMatch);
        return setMatches(found.data.matches);
      }
    }
    await submit(() =>
      upsertCustomerContact({
        id: contactId,
        ...companyInput(company),
        ...form,
      }),
    );
  }

  async function pickMatch(
    match: ContactMatch,
    form: ContactForm,
    mode: "add" | "transfer",
  ) {
    const moves =
      mode === "transfer" &&
      canTransfer &&
      match.isActive &&
      !isSameCompany(match.company, company.kind, company.id);
    await submit(() =>
      moves
        ? transferCustomerContact({
            fromContactId: match.contactId,
            // REGLA: si se cambia de empresa deja todas las que atendía (decisión 2026-11-16).
            alsoCloseIds: (matches ?? [])
              .filter((m) => m.personId === match.personId && m.isActive)
              .map((m) => m.contactId),
            ...companyInput(company),
            reason: "",
            ...form,
          })
        : upsertCustomerContact({
            id: null,
            ...companyInput(company),
            personId: match.personId,
            ...form,
          }),
    );
  }

  return {
    isPending,
    error,
    matches,
    hiddenMatch,
    // Hay coincidencias por decidir antes de guardar.
    mustChoose: (matches?.length ?? 0) > 0 || hiddenMatch,
    save,
    pickMatch,
    createAnyway: (form: ContactForm) => {
      setMatches([]);
      setHiddenMatch(false);
      return submit(() =>
        upsertCustomerContact({ id: null, ...companyInput(company), ...form }),
      );
    },
  };
}
