// src/features/admin/contact-point-drafts.ts
// Borradores de las listas de correos y teléfonos en los formularios (decisión 2026-12-01): los tipos que ofrece cada
// canal, sus nombres y la conversión entre lo guardado y lo que se edita.
import type {
  ContactChannel,
  ContactPoint,
  ContactPointInput,
} from "./schemas/contact-points-schema";

export type ContactPointType = NonNullable<ContactPoint["type"]>;

// POR QUÉ: la clave solo vive en el navegador, para que React no confunda filas al quitar una del medio.
export type ContactPointDraft = {
  key: string;
  value: string;
  type: ContactPointType | null;
  label: string;
  isPrimary: boolean;
};

export const CONTACT_POINT_TYPE_LABELS: Record<ContactPointType, string> = {
  MOVIL: "Móvil",
  OFICINA: "Oficina",
  WHATSAPP: "WhatsApp",
  PERSONAL: "Personal",
  SOPORTE: "Soporte",
  FACTURACION: "Facturación",
  OTRO: "Otro",
};

const TYPES: Record<ContactChannel, ContactPointType[]> = {
  PHONE: [
    "MOVIL",
    "OFICINA",
    "WHATSAPP",
    "PERSONAL",
    "SOPORTE",
    "FACTURACION",
    "OTRO",
  ],
  EMAIL: ["OFICINA", "PERSONAL", "SOPORTE", "FACTURACION", "OTRO"],
};

export function contactPointTypeOptions(channel: ContactChannel) {
  return TYPES[channel].map((id) => ({
    id,
    label: CONTACT_POINT_TYPE_LABELS[id],
  }));
}

let seq = 0;

export function blankContactPoint(isPrimary = false): ContactPointDraft {
  seq += 1;
  return { key: `cp-${seq}`, value: "", type: null, label: "", isPrimary };
}

// Sin datos, el formulario empieza con una fila en blanco, como el campo de un solo valor de antes.
export function toContactPointDrafts(
  points: readonly ContactPoint[],
): ContactPointDraft[] {
  if (points.length === 0) return [blankContactPoint(true)];
  return points.map((p) => ({
    ...blankContactPoint(p.isPrimary),
    value: p.value,
    type: p.type,
    label: p.label ?? "",
  }));
}

export function fromContactPointDrafts(
  drafts: readonly ContactPointDraft[],
): ContactPointInput[] {
  return drafts.map(({ key: _key, ...d }) => ({
    ...d,
    label: d.label || null,
  }));
}

// La lista como se muestra en una línea: el principal primero.
export function contactPointsText(points: readonly ContactPoint[]): string {
  return [...points]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .map((p) => p.value)
    .join(" · ");
}

// La principal de lo que se va a enviar (la marcada con valor o la primera con valor), para el aviso de duplicados.
export function primaryInputValue(
  points: readonly ContactPointInput[],
): string | null {
  const filled = points.filter((p) => p.value.trim());
  return (filled.find((p) => p.isPrimary) ?? filled[0])?.value.trim() ?? null;
}
