// src/features/assets/components/asset-facts.tsx
// Datos del equipo: serial, compra, garantía (con aviso si venció) y el costo de compra solo para quien lo ve
// (AGENTS.md §2.12, regla 12: el costo llega null a quien no lo ve).
import type { ReactNode } from "react";
import { toBusinessDate } from "@/domain/calendar/business-date";
import { formatAmount } from "@/lib/format-amount";
import { formatTypedDate } from "@/lib/parse-typed-date";
import type { AssetDetail } from "../types";

type Props = {
  asset: Pick<
    AssetDetail,
    "serial" | "purchasedOn" | "warrantyUntil" | "purchaseCostUsd"
  >;
  // Editar los datos de compra, solo para quien registra el costo.
  action?: ReactNode;
};

export function AssetFacts({ asset, action }: Props) {
  // TRAMPA: la fecha UTC ya es mañana desde las 20:00 en La Paz (regla 5).
  const today = toBusinessDate(new Date());
  const expired = asset.warrantyUntil !== null && asset.warrantyUntil < today;
  const rows: [string, string][] = [
    ["Serial", asset.serial ?? "—"],
    ["Compra", asset.purchasedOn ? formatTypedDate(asset.purchasedOn) : "—"],
    [
      "Garantía",
      asset.warrantyUntil
        ? `${expired ? "Venció el" : "Hasta el"} ${formatTypedDate(asset.warrantyUntil)}`
        : "—",
    ],
  ];
  if (asset.purchaseCostUsd !== null)
    rows.push([
      "Costo de compra",
      `$us ${formatAmount(asset.purchaseCostUsd)}`,
    ]);
  return (
    <section
      className="kr-surface rounded-xl p-4"
      aria-labelledby="datos-equipo"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="datos-equipo" className="text-sm font-medium">
          Datos del equipo
        </h2>
        {action}
      </div>
      <dl className="grid gap-2.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[9rem_1fr] gap-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="truncate tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
