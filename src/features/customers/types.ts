// src/features/customers/types.ts
// Tipos de presentación del directorio de contactos y de la ficha de la persona (decisión 2026-11-06).
import type { ContactCompany } from "@/domain/customers/contact-company";
import type { ContactPoint } from "@/features/admin/schemas/contact-points-schema";
import type { CustomerContactView } from "@/features/admin/types";

export type ContactFilters = {
  query: string;
  customerId: string | null;
  supplierId: string | null;
  areaId: string | null;
  userId: string | null;
  onlyActive: boolean;
};

export type DirectoryContact = CustomerContactView & {
  // Cliente o proveedor del puesto (decisión 2026-11-30).
  company: ContactCompany;
};

export type ContactPersonView = {
  id: string;
  name: string;
  // Correos y teléfonos personales (listas, decisión 2026-12-01): vacíos salvo para quien gestiona el catálogo.
  personalEmails: ContactPoint[];
  personalPhones: ContactPoint[];
  positions: DirectoryContact[];
};

// Proveedor en la pestaña «Proveedores» de Clientes y su ficha de contactos (decisión 2026-11-30).
export type SupplierRow = {
  id: string;
  name: string;
  taxId: string | null;
  isActive: boolean;
  contactCount: number;
};

export type SupplierDetail = Omit<SupplierRow, "contactCount"> & {
  contacts: CustomerContactView[];
};
