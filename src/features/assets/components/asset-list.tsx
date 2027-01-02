// src/features/assets/components/asset-list.tsx
// Listado de activos con su etiqueta, configuración, estado y quién o dónde lo tiene; cada uno abre su ficha
// (AGENTS.md §2.12).
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import type { AssetListRow } from "../types";
import { ASSET_STATUS_LABELS } from "./asset-labels";
import { ConditionBadge } from "./condition-badge";

type Props = { assets: AssetListRow[]; search: string; canOperate: boolean };

export function AssetList({ assets, search, canOperate }: Props) {
  if (assets.length === 0)
    return search ? (
      <KrakenEmpty title={`Ningún activo coincide con «${search}».`}>
        Busca por etiqueta, serial, marca, modelo, nombre del equipo o persona.
      </KrakenEmpty>
    ) : (
      <KrakenEmpty title="Aún no hay activos a la vista.">
        {canOperate
          ? "Registra el primero con «Nuevo activo»; queda en el almacén general de su ciudad."
          : "Cuando TI te asigne un equipo, aparecerá aquí."}
      </KrakenEmpty>
    );
  return (
    <ul className="kr-solid divide-y divide-border/60 rounded-xl">
      {assets.map((asset) => (
        <li key={asset.id}>
          <Link
            href={`/activos/${asset.id}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
          >
            <span className="w-28 shrink-0 font-mono text-xs tabular-nums">
              {asset.tag}
            </span>
            <div className="order-first min-w-0 flex-1 basis-full lg:order-none lg:basis-0">
              <p className="font-medium break-words">
                {asset.hostname ?? model(asset)}
              </p>
              <p className="text-xs break-words text-muted-foreground">
                {[
                  asset.hostname && model(asset),
                  asset.configuration || "Sin piezas registradas",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {asset.condition !== "BUENO" && (
              <ConditionBadge condition={asset.condition} />
            )}
            {asset.isDomainJoined === false && (
              <Badge variant="destructive">Fuera de dominio</Badge>
            )}
            <span className="hidden w-44 truncate text-xs text-muted-foreground lg:block">
              {asset.placeLabel}
            </span>
            <Badge variant="outline">{ASSET_STATUS_LABELS[asset.status]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// POR QUÉ: con nombre de equipo (el de Intune o Entra), ese es el título; la categoría y el modelo bajan.
function model(asset: AssetListRow): string {
  return [asset.categoryName, asset.description].filter(Boolean).join(" · ");
}
