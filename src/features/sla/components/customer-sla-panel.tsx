// src/features/sla/components/customer-sla-panel.tsx
// Pestaña «SLA» de la ficha del cliente: por modalidad y prioridad, el SLA que rige para sus tickets, propio o el
// general (AGENTS.md §2.7, decisión 2026-12-12). Quien lo gestiona edita el propio; el resto lo lee.
import type { CustomerSlaRow } from "../types";
import { CustomerSlaReportForm } from "./customer-sla-report-form";
import { SlaPolicyRow } from "./sla-policy-row";

const MODALITY_TITLES = {
  H8X5: "8x5 · horas de oficina de la ciudad del ticket",
  H24X7: "24x7 · todas las horas",
} as const;
const PRIORITY_LABELS = {
  CRITICA: "Crítica",
  ALTA: "Alta",
  MEDIA: "Media",
  BAJA: "Baja",
} as const;

type Props = {
  customerId: string;
  rows: CustomerSlaRow[];
  canManage: boolean;
  // Mes en curso (aaaa-mm) si quien mira puede descargar el informe mensual.
  reportMonth: string | null;
};

export function CustomerSlaPanel({
  customerId,
  rows,
  canManage,
  reportMonth,
}: Props) {
  return (
    <div className="grid gap-6">
      {reportMonth && (
        <CustomerSlaReportForm
          customerId={customerId}
          defaultMonth={reportMonth}
        />
      )}
      <p className="text-sm text-muted-foreground">
        {canManage
          ? "Marca «Propia» para que esta empresa tenga su propio tiempo en esa prioridad; sin marcar rige el SLA general. Los cambios alcanzan también a sus tickets abiertos."
          : "SLA que rige para los tickets de esta empresa: el propio de su contrato o, si no tiene, el general."}
      </p>
      {(["H8X5", "H24X7"] as const).map((modality) => (
        <section
          key={modality}
          className="grid gap-3"
          aria-labelledby={`sla-cliente-${modality}`}
        >
          <h3 id={`sla-cliente-${modality}`} className="text-sm font-medium">
            {MODALITY_TITLES[modality]}
          </h3>
          <ul className="kr-solid divide-y divide-border/60 rounded-xl">
            {rows
              .filter((r) => r.modality === modality)
              .map((row) =>
                canManage ? (
                  <SlaPolicyRow
                    key={row.priority}
                    row={row}
                    customer={{ id: customerId, general: row.general }}
                  />
                ) : (
                  <ReadOnlyRow key={row.priority} row={row} />
                ),
              )}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ReadOnlyRow({ row }: { row: CustomerSlaRow }) {
  const own = row.isActive;
  const rule = own ? row : row.general;
  return (
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-sm">
      <span className="w-20 font-medium">{PRIORITY_LABELS[row.priority]}</span>
      {rule.isActive ? (
        <span className="tabular-nums">
          {hours(rule.firstResponseMinutes)} de primera respuesta ·{" "}
          {hours(rule.resolutionMinutes)} de resolución
        </span>
      ) : (
        <span className="text-muted-foreground">No se mide</span>
      )}
      <span className="text-xs text-muted-foreground">
        {own ? "Propio de la empresa" : "General"}
      </span>
    </li>
  );
}

const hours = (minutes: number | null) =>
  minutes === null ? "—" : `${Number((minutes / 60).toFixed(2))} h`;
