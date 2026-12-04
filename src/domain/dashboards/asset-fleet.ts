// src/domain/dashboards/asset-fleet.ts
// Indicadores del parque de activos (AGENTS.md §2.12 y §6): equipos por estado, tipo y ciudad, ficha de TI en
// riesgo (fuera de dominio, sin cifrar, sin cumplir políticas, antivirus con problemas, sin conectarse), origen de la ficha (Intune, Entra o
// manual), garantías, antigüedad, recepciones sin confirmar y solicitudes pendientes.
// Una foto de hoy: recibe la fecha de negocio, nunca la lee del reloj (regla 8).

export type FleetAsset = {
  status: "EN_ALMACEN" | "ASIGNADO" | "EN_TRANSITO" | "EN_REPARACION" | "BAJA";
  categoryName: string;
  cityName: string | null;
  hasItProfile: boolean;
  isDomainJoined: boolean | null;
  isDiskEncrypted: boolean | null;
  profileSource: "MANUAL" | "INTUNE" | "ENTRA";
  isCompliant: boolean | null;
  // Semáforo de Defender (toDefenderHealth); null si Intune no lo reporta.
  antivirusTone: "ok" | "warn" | "bad" | null;
  // Fechas de negocio «aaaa-mm-dd».
  purchasedOn: string | null;
  warrantyUntil: string | null;
  // Fecha de negocio de la última conexión que reportó Intune o Entra.
  lastSeenOn: string | null;
  isReceiptPending: boolean;
};

export type Count = { label: string; count: number };

export type FleetSummary = {
  total: number;
  assigned: number;
  inStock: number;
  inTransitOrRepair: number;
  byCategory: Count[];
  byCity: Count[];
  outOfDomain: number;
  unencrypted: number;
  byProfileSource: Count[];
  nonCompliant: number;
  antivirusIssues: number;
  staleDevices: number;
  warrantyExpired: number;
  warrantyEndingSoon: number;
  age: Count[];
  receiptsPending: number;
  pendingRequests: number;
  oldestRequestDays: number | null;
};

const SOON_DAYS = 90;
const STALE_DAYS = 30;
const SOURCE_LABELS: Record<FleetAsset["profileSource"], string> = {
  INTUNE: "Intune",
  ENTRA: "Entra",
  MANUAL: "Manual",
};
const AGE_BUCKETS = [
  "Menos de 1 año",
  "1 a 2 años",
  "2 a 3 años",
  "3 a 4 años",
  "4 años o más",
  "Sin fecha",
];

export function summarizeAssetFleet(
  assets: readonly FleetAsset[],
  pendingRequestDates: readonly string[],
  today: string,
): FleetSummary {
  const live = assets.filter((a) => a.status !== "BAJA");
  const profiled = live.filter((a) => a.hasItProfile);
  const oldest =
    pendingRequestDates.length > 0
      ? Math.max(...pendingRequestDates.map((d) => daysBetween(d, today)))
      : null;
  return {
    total: live.length,
    assigned: live.filter((a) => a.status === "ASIGNADO").length,
    inStock: live.filter((a) => a.status === "EN_ALMACEN").length,
    inTransitOrRepair: live.filter(
      (a) => a.status === "EN_TRANSITO" || a.status === "EN_REPARACION",
    ).length,
    byCategory: countBy(live, (a) => a.categoryName),
    byCity: countBy(live, (a) => a.cityName ?? "Sin ciudad"),
    outOfDomain: profiled.filter((a) => a.isDomainJoined === false).length,
    unencrypted: profiled.filter((a) => a.isDiskEncrypted === false).length,
    byProfileSource: countBy(profiled, (a) => SOURCE_LABELS[a.profileSource]),
    nonCompliant: profiled.filter((a) => a.isCompliant === false).length,
    antivirusIssues: profiled.filter(
      (a) => a.antivirusTone === "warn" || a.antivirusTone === "bad",
    ).length,
    staleDevices: profiled.filter(
      (a) =>
        a.lastSeenOn !== null && daysBetween(a.lastSeenOn, today) > STALE_DAYS,
    ).length,
    warrantyExpired: live.filter(
      (a) => a.warrantyUntil !== null && a.warrantyUntil < today,
    ).length,
    warrantyEndingSoon: live.filter((a) => {
      if (a.warrantyUntil === null || a.warrantyUntil < today) return false;
      return daysBetween(today, a.warrantyUntil) <= SOON_DAYS;
    }).length,
    age: ageBuckets(live, today),
    receiptsPending: live.filter((a) => a.isReceiptPending).length,
    pendingRequests: pendingRequestDates.length,
    oldestRequestDays: oldest,
  };
}

function countBy(
  assets: readonly FleetAsset[],
  key: (a: FleetAsset) => string,
): Count[] {
  const counts = new Map<string, number>();
  for (const asset of assets)
    counts.set(key(asset), (counts.get(key(asset)) ?? 0) + 1);
  return [...counts]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"));
}

function ageBuckets(assets: readonly FleetAsset[], today: string): Count[] {
  const counts = AGE_BUCKETS.map((label) => ({ label, count: 0 }));
  for (const asset of assets) {
    const index = asset.purchasedOn
      ? Math.min(Math.floor(daysBetween(asset.purchasedOn, today) / 365), 4)
      : 5;
    counts[index].count++;
  }
  return counts;
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}
