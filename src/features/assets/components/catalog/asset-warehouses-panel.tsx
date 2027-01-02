// src/features/assets/components/catalog/asset-warehouses-panel.tsx
// Almacenes de activos (AGENTS.md §2.12): alta en línea, renombrar y dar de baja o reactivar. Solo el administrador
// del sistema; el de tránsito no se toca.
"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { setAssetWarehouseActive } from "../../actions/set-asset-warehouse-active";
import { upsertAssetWarehouse } from "../../actions/upsert-asset-warehouse";
import type { AssetCatalogs } from "../../types";
import { useAssetAction } from "../use-asset-action";

const KINDS = [
  { id: "GENERAL", label: "General de la ciudad" },
  { id: "REPARACION", label: "Reparación" },
];

const KIND_TEXT = {
  GENERAL: "General",
  TRANSITO: "Tránsito",
  REPARACION: "Reparación",
};

type Props = Pick<AssetCatalogs, "warehouses" | "cities">;

export function AssetWarehousesPanel({ warehouses, cities }: Props) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"GENERAL" | "REPARACION">("GENERAL");
  const [cityId, setCityId] = useState<string | null>(null);
  const { run, isPending, error } = useAssetAction();

  async function create() {
    if (
      await run(() =>
        upsertAssetWarehouse({ id: null, code, name, kind, cityId }),
      )
    ) {
      setCode("");
      setName("");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <section
        className="kr-surface grid gap-3 rounded-xl p-4 sm:grid-cols-2 lg:grid-cols-[8rem_1fr_12rem_12rem_auto] sm:items-end"
        aria-label="Nuevo almacén"
      >
        <Input
          aria-label="Código"
          placeholder="ACT-TJ"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Input
          aria-label="Nombre"
          placeholder="Activos Tarija"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <OptionSelect
          aria-label="Tipo"
          value={kind}
          options={KINDS}
          onValueChange={(v) =>
            setKind(v === "REPARACION" ? "REPARACION" : "GENERAL")
          }
        />
        <OptionSelect
          aria-label="Ciudad"
          value={cityId}
          options={cities}
          emptyLabel="Sin ciudad"
          onValueChange={setCityId}
        />
        <Button
          onClick={create}
          disabled={isPending || code.length < 2 || name.trim().length < 2}
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          Agregar
        </Button>
      </section>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <ul className="kr-solid divide-y divide-border/60 rounded-xl">
        {warehouses.map((w) => (
          <li
            key={w.id}
            className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm"
          >
            <span className="w-28 font-mono text-xs">{w.code}</span>
            <span
              className={`min-w-0 flex-1 basis-40 ${w.isActive ? "font-medium" : "text-muted-foreground line-through"}`}
            >
              {w.name}
            </span>
            <span className="text-muted-foreground">{w.cityName ?? "—"}</span>
            <Badge variant="outline">{KIND_TEXT[w.kind]}</Badge>
            {w.kind !== "TRANSITO" && (
              <Button
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={() =>
                  run(() =>
                    setAssetWarehouseActive({
                      id: w.id,
                      isActive: !w.isActive,
                    }),
                  )
                }
              >
                {w.isActive ? "Dar de baja" : "Reactivar"}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
