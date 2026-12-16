// src/features/sales-control/components/lines/cv-totals-panel.tsx
// Panel lateral fijo del editor: totales USD y Bs (o el precio final), factor global, margen, servicios propios, GROSS UP y RET DIMA
// (si sus columnas se ven), venta por área (con más de una), áreas y aprobadores que se generarán al enviar y el cobro de las líneas (AGENTS.md §2.1,
// §2.2, §2.3 y §5).
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { formatAmount } from "@/lib/format-amount";
import type { LinesSummary } from "../../line-pricing";
import type { Option } from "../../types";
import { CvAreaSplit } from "./cv-area-split";
import { CvSaleTotal, type SaleTotalFinalPrice } from "./cv-sale-total";
import type { OptionalTotal } from "./optional-totals";

type Props = {
  summary: LinesSummary;
  areas: Option[];
  /** null fuera de BORRADOR: las solicitudes reales están en el panel de aprobaciones. */
  approvers: string[] | null;
  thresholdUsd: string;
  canSeeCosts: boolean;
  optionalTotals: OptionalTotal[];
  finalPrice: SaleTotalFinalPrice;
  saleFxRate: string;
  // Cobro de las líneas (decisión 2026-12-02); se dibuja solo si tiene algo que mostrar.
  collection: ReactNode;
};

export function CvTotalsPanel({
  summary,
  areas,
  approvers,
  thresholdUsd,
  canSeeCosts,
  optionalTotals,
  finalPrice,
  saleFxRate,
  collection,
}: Props) {
  const { totals } = summary;

  return (
    <aside
      data-tour="cv-totales"
      className="grid content-start gap-4 kr-surface rounded-xl p-4 lg:grid-cols-[minmax(180px,auto)_minmax(0,1fr)_minmax(220px,280px)] lg:gap-6 2xl:sticky 2xl:top-14 2xl:self-start 2xl:grid-cols-1 2xl:gap-4"
      aria-label="Totales del CV"
    >
      <CvSaleTotal
        computedSaleUsd={totals.totalSaleUsd}
        computedSaleBs={totals.totalSaleBs}
        saleFxRate={saleFxRate}
        finalPrice={finalPrice}
      />
      {canSeeCosts && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-3 text-sm sm:grid-cols-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 2xl:grid-cols-2 2xl:border-t 2xl:border-l-0 2xl:pt-3 2xl:pl-0">
          <Metric
            label="Costo USD"
            value={formatAmount(totals.totalCostUsd.toFixed(2))}
          />
          <Metric
            label="Costo Bs"
            value={formatAmount(totals.totalCostBs.toFixed(2))}
          />
          <Metric
            label="Factor global"
            value={totals.factor ? totals.factor.toFixed(2) : "—"}
          />
          <Metric
            label="Margen"
            value={totals.marginPct ? `${totals.marginPct.toFixed(2)}%` : "—"}
          />
          <Metric
            label="Margen USD"
            value={formatAmount(totals.marginUsd.toFixed(2))}
          />
          <Metric
            label="Servicios propios"
            value={formatAmount(totals.ownServicesSaleUsd.toFixed(2))}
          />
          {optionalTotals.map(({ label, valueUsd }) => (
            <Metric
              key={label}
              label={`${label} USD`}
              value={formatAmount(valueUsd)}
            />
          ))}
        </dl>
      )}
      <CvAreaSplit
        shares={summary.areaSales}
        areas={areas}
        hasFinalPrice={finalPrice.value !== null}
      />
      {summary.invalidCount > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-warning/12 px-3 py-2 text-xs text-warning">
          <TriangleAlert
            className="mt-px size-3.5 shrink-0"
            aria-hidden="true"
          />
          {summary.invalidCount === 1
            ? "1 línea tiene"
            : `${summary.invalidCount} líneas tienen`}{" "}
          datos por completar y no suma.
        </p>
      )}
      {approvers && (
        <div className="grid content-start gap-2 border-t pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 2xl:border-t 2xl:border-l-0 2xl:pt-3 2xl:pl-0">
          <p className="text-xs font-medium text-muted-foreground">
            Aprobarán al enviar
          </p>
          {approvers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Agrega líneas con área para ver los aprobadores.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {approvers.map((label) => (
                <li
                  key={label}
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${label === "Gerente general" ? "bg-primary/10 text-primary" : "bg-secondary"}`}
                >
                  {label}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            El gerente general se suma desde USD {formatAmount(thresholdUsd)}.
          </p>
        </div>
      )}
      {collection}
    </aside>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
