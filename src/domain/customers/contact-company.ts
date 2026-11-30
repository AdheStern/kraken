// src/domain/customers/contact-company.ts
// Empresa de un puesto de contacto: un cliente o un proveedor (decisión 2026-11-30).

export type ContactCompanyKind = "CLIENTE" | "PROVEEDOR";

export type ContactCompany = {
  kind: ContactCompanyKind;
  id: string;
  name: string;
};

export function isSameCompany(
  company: ContactCompany,
  kind: ContactCompanyKind,
  id: string,
): boolean {
  return company.kind === kind && company.id === id;
}
