// src/features/sales-control/components/lines/cv-area-split.tsx
// Venta por área en el panel de totales, solo si las líneas son de más de un área: cuánto y qué % del total
// corresponde a cada una (AGENTS.md §2.1). Es venta, no costo: la ve todo el que ve el CV.
import type { AreaSaleShare } from "@/domain/pricing/split-sale-by-area";
import { formatAmount } from "@/lib/format-amount";
import type { Option } from "../../types";

type Props = {
  shares: AreaSaleShare[];
  areas: Option[];
  hasFinalPrice: boolean;
};

export function CvAreaSplit({ shares, areas, hasFinalPrice }: Props) {
  if (shares.length < 2) return null;
  const labelOf = (id: string) =>
    areas.find((area) => area.id === id)?.label ?? "Área";
  return (
    <div className="grid content-start gap-2 border-t pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 2xl:border-t 2xl:border-l-0 2xl:pt-3 2xl:pl-0">
      <p className="text-xs font-medium text-muted-foreground">
        Venta por área
      </p>
      <ul className="grid gap-2 text-sm">
        {shares.map((share) => {
          const pct = share.sharePct?.toFixed(1) ?? null;
          return (
            <li key={share.areaId} className="grid gap-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate">{labelOf(share.areaId)}</span>
                <span className="font-medium tabular-nums">
                  {formatAmount(share.saleUsd.toFixed(2))}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    {pct === null ? "—" : `${pct}%`}
                  </span>
                </span>
              </span>
              <span className="h-1.5 rounded-full bg-muted" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-chart-1"
                  style={{ width: `${pct ?? 0}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {hasFinalPrice && (
        <p className="text-xs text-muted-foreground">
          Sobre la suma de las líneas, no sobre el precio final.
        </p>
      )}
    </div>
  );
}
