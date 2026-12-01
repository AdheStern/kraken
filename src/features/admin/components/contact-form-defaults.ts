// src/features/admin/components/contact-form-defaults.ts
// Valores iniciales del formulario del puesto de contacto: los datos del puesto y sus listas de correos y teléfonos
// (decisión 2026-12-01); los otros puestos con los mismos datos vienen marcados para recibir los cambios (2026-11-16).
import { toContactPointDrafts } from "../contact-point-drafts";
import type { CustomerContactView } from "../types";

export function contactFormDefaults(contact?: CustomerContactView) {
  return {
    text: { name: contact?.name ?? "", position: contact?.position ?? "" },
    links: {
      municipalityId: contact?.municipalityId ?? null,
      branchId: contact?.branchId ?? null,
      areaIds: contact?.areaIds ?? [],
      userIds: contact?.userIds ?? [],
      syncContactIds: (contact?.otherActive ?? [])
        .filter((s) => s.email === contact?.email && s.phone === contact?.phone)
        .map((s) => s.contactId),
    },
    emails: toContactPointDrafts(contact?.emails ?? []),
    phones: toContactPointDrafts(contact?.phones ?? []),
  };
}
