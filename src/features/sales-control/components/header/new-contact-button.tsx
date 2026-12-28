// src/features/sales-control/components/header/new-contact-button.tsx
// Botón «+» junto al contacto de la cabecera: abre el panel de contactos del cliente sin salir del CV y entrega el
// contacto guardado para prellenar sus datos (AGENTS.md §2.1, decisión 2026-12-28).
"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactSheet } from "@/features/admin/components/contact-sheet";
import { findCvContactOptions } from "../../actions/find-cv-contact-options";
import type { CvContactOption, CvNewContact } from "../../types";

type Props = {
  newContact: CvNewContact;
  onCreated: (contact: CvContactOption) => void;
};

export function NewContactButton({ newContact, onCreated }: Props) {
  const { versionId, customerId, options, canManage } = newContact;

  async function select(contactId: string) {
    const result = await findCvContactOptions({ versionId, customerId });
    // LIMITACIÓN: si esta lectura falla, el contacto ya está creado y aparece en la lista para elegirlo a mano.
    const created =
      result.ok && result.data.find((contact) => contact.id === contactId);
    if (created) onCreated(created);
  }

  return (
    <ContactSheet
      company={{ kind: "CLIENTE", id: customerId }}
      options={options}
      canManage={canManage}
      onSaved={select}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Crear un contacto del cliente"
          title="Crear un contacto del cliente"
        >
          <Plus aria-hidden="true" />
        </Button>
      }
    />
  );
}
