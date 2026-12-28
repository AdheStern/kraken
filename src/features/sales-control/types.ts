// src/features/sales-control/types.ts
// Tipos de presentación del Control de Venta (nunca entidades Prisma completas; montos como texto).

import type { LineComparison } from "@/domain/sales-control/compare-versions";
import type { ContactFormOptions } from "@/features/admin/types";
import type { ApprovalStatus, CvVersionStatus } from "@/generated/prisma/enums";
import type { CustomerSnapshot } from "./customer-snapshot";

export type Option = { id: string; label: string; hint?: string };

// Contacto del catálogo del cliente: elegirlo prellena el contacto de la cabecera (AGENTS.md §2.1).
export type CvContactOption = Option & {
  name: string;
  email: string;
  phone: string;
  // Todos sus correos y teléfonos, el principal primero (listas, decisión 2026-12-01).
  emails: string[];
  phones: string[];
  // Dirección de su sucursal; vacía si no tiene (el CV usa entonces la dirección general del cliente).
  address: string;
};

// Alta de un contacto del cliente desde la cabecera (decisión 2026-12-28); null si quien edita no crea contactos.
export type CvNewContact = {
  versionId: string;
  customerId: string;
  options: ContactFormOptions;
  canManage: boolean;
};

/** TC que propone el alta de un CV; `effectiveOn` (aaaa-mm-dd) es null si no hay TC oficial cargado. */
export type CvDefaultFx = {
  costFxRate: string;
  saleFxRate: string;
  effectiveOn: string | null;
};

export type CvFormOptions = {
  cities: Option[];
  customers: Option[];
  technologies: Option[];
  serviceTypes: Option[];
  people: (Option & { image: string | null })[];
};

export type CvListRow = {
  id: string;
  code: string;
  isOpeningBalance: boolean;
  versionLabel: string;
  title: string;
  customerName: string;
  cityCode: string;
  status: CvVersionStatus;
  // null: el usuario no ve costos de este CV (§2.9, regla 12).
  totalCostUsd: string | null;
  // El precio final en USD si se fijó; si no, el calculado por las líneas (§2.3).
  totalSaleUsd: string;
  hasFinalPrice: boolean;
  updatedAt: string;
  areas: string[];
  sellers: { id: string; name: string; image: string | null }[];
};

// Página del listado: firstIndex y lastIndex cuentan desde 1 («26–50 de 132»).
export type CvListPage = {
  rows: CvListRow[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  firstIndex: number;
  lastIndex: number;
};

export type CvListFilterOptions = {
  cities: Option[];
  areas: Option[];
  sellers: Option[];
};

export type CvAttachmentView = {
  id: string;
  kind: "OC_CLIENTE" | "OTRO";
  fileName: string;
  sizeBytes: number;
  versionLabel: string | null;
  uploadedBy: string;
  createdAt: string;
  canDelete: boolean;
};

export type CvAttachments = {
  canUpload: boolean;
  // POR QUÉ: sin almacén configurado la sección lo dice en lugar de fallar al subir (ADR-16).
  filesEnabled: boolean;
  items: CvAttachmentView[];
};

export type CvEditorHeader = {
  cvId: string;
  versionId: string;
  code: string;
  isOpeningBalance: boolean;
  versionLabel: string;
  status: CvVersionStatus;
  cityName: string;
  customerId: string;
  customerName: string;
  customerTaxId: string;
  customerAddress: string;
  title: string;
  issuedOn: string;
  sellerIds: string[];
  presalesIds: string[];
  postsalesIds: string[];
  mainTechnologyId: string | null;
  serviceTypeId: string | null;
  isNewTechnology: boolean;
  snapshot: CustomerSnapshot | null;
  endCustomerId: string | null;
  customerPoNumber: string;
  customerPoDate: string;
  paymentTerms: string;
  isForeignPayment: boolean;
  deliveryOn: string;
  notes: string;
  costFxRate: string;
  saleFxRate: string;
  officialFxRate: string | null;
  // Último ajuste del TC por Administración (decisión 2026-12-02); null si nunca se ajustó.
  fxAdjustment: { byName: string; at: string } | null;
  revision: string;
};

export type CvVersionSummary = {
  id: string;
  number: number;
  label: string;
  status: CvVersionStatus;
  reason: string | null;
  createdByName: string;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
};

export type CvApprovalItem = {
  id: string;
  label: string;
  status: ApprovalStatus;
  comment: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  canDecide: boolean;
};

// Precio final del total que fijaron Administración o el GG (§2.3, decisión 2026-11-19); montos como texto.
export type CvFinalPriceView = {
  saleUsd: string | null;
  saleBs: string | null;
  baseSaleUsd: string;
  reason: string;
  byName: string;
  at: string;
};

export type CvFinalPriceState = {
  value: CvFinalPriceView | null;
  canSet: boolean;
  /** % de diferencia que la confirmación resalta (`cv.precio_final_desvio_max_pct`). */
  maxDeviationPct: string;
};

export type CvEditorData = {
  header: CvEditorHeader;
  finalPrice: CvFinalPriceState;
  canEdit: boolean;
  // Solo observaciones, PO#, activación, seriales y notas/seriales/PO# del leasing de la versión aprobada (§2.3).
  canEditPostSale: boolean;
  // GROSS UP y RET DIMA de las líneas, en cualquier estado (§2.3).
  canEditWithholdings: boolean;
  // Rango de activación de las licencias, en cualquier estado salvo ANULADA (§2.3, decisión 2026-11-27).
  canEditActivation: boolean;
  // Color de fila y seriales, en cualquier estado salvo ANULADA (decisión 2026-12-02).
  canEditLineMarks: boolean;
  // N° de factura y cobro de las líneas, en cualquier estado salvo ANULADA (decisión 2026-12-02).
  canEditBilling: boolean;
  // Cabecera editable; fuera del borrador del comercial, sin los TC (§2.3).
  canEditHeader: boolean;
  fxLocked: boolean;
  canSeeCosts: boolean;
  canExport: boolean;
  versionNumber: number;
  isLatest: boolean;
  latestStatus: CvVersionStatus;
  canManage: boolean;
  versions: CvVersionSummary[];
  approvals: CvApprovalItem[];
};

export type ProductOption = {
  id: string;
  code: string;
  description: string;
  technologyId: string | null;
  unitId: string | null;
  itemType: "HARDWARE" | "INTANGIBLE" | "SERVICIO";
};

export type CvGridOptions = {
  areas: Option[];
  suppliers: Option[];
  technologies: Option[];
  units: (Option & { isHours: boolean; isTerm: boolean })[];
  products: ProductOption[];
  /** Costo promedio por producto en el almacén de la ciudad del CV; solo para quien edita y ve costos (§2.8). */
  stockCosts?: ReadonlyMap<string, string>;
  // POR QUÉ: proyectos activos del cliente del CV, para el alcance PROYECTO de una bolsa (§2.4).
  projects: Option[];
};

export type CvComparisonData = {
  cvId: string;
  fromLabel: string;
  toLabel: string;
  rows: LineComparison[];
  totals: { label: string; before: string; after: string; diff: string }[];
};

export type CvHoursView = {
  label: string;
  title: string;
  customerName: string;
  cityName: string;
  sellerNames: string[];
  lines: {
    id: string;
    description: string;
    // POR QUÉ: en un contrato por vigencia es el tope en horas (null = sin tope), no la cantidad facturada.
    hours: string | null;
    isContract: boolean;
    areaCode: string | null;
    modality: "H8X5" | "H24X7" | null;
    expiresOn: string | null;
    bag: {
      id: string;
      status: "ACTIVA" | "AGOTADA" | "VENCIDA" | "CERRADA";
      balanceMinutes: number;
      isUncapped: boolean;
    } | null;
  }[];
};

export type PendingApprovalItem = {
  requestId: string;
  cvId: string;
  versionNumber: number;
  versionLabel: string;
  title: string;
  customerName: string;
  // El precio final en USD si se fijó; si no, el calculado por las líneas (§2.3).
  totalSaleUsd: string;
  hasFinalPrice: boolean;
  areaCodes: string[];
  requestLabel: string;
  submittedAt: string;
};
