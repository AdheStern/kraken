// src/features/admin/contact-company-href.ts
// Dónde se abre la ficha de la empresa de un contacto, en su pestaña de contactos (decisión 2026-11-30).
import type { ContactCompany } from "@/domain/customers/contact-company";

export function companyHref(company: ContactCompany): string {
  return company.kind === "CLIENTE"
    ? `/clientes/${company.id}?pestana=contactos`
    : `/clientes/proveedores/${company.id}`;
}
