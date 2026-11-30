// src/features/admin/contact-company-href.ts
// Dónde se abre la ficha de la empresa de un contacto y cómo se envía a las actions (decisión 2026-11-30).
import type {
  CompanyRef,
  ContactCompany,
} from "@/domain/customers/contact-company";

export function companyHref(company: ContactCompany): string {
  return company.kind === "CLIENTE"
    ? `/clientes/${company.id}?pestana=contactos`
    : `/clientes/proveedores/${company.id}`;
}

// El cliente o el proveedor como lo esperan upsertCustomerContact y transferCustomerContact.
export function companyInput(company: CompanyRef) {
  return company.kind === "CLIENTE"
    ? { customerId: company.id, supplierId: null }
    : { customerId: null, supplierId: company.id };
}
