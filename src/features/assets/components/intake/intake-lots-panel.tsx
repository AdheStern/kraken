// src/features/assets/components/intake/intake-lots-panel.tsx
// Panel del ingreso de activos: cada modelo con sus seriales leídos (tocarlo lo vuelve el activo, × quita un serial)
// y los que ya tienen ficha en Kraken, que impiden registrar (AGENTS.md §2.12).
"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AssetFormOptions } from "../../types";
import type { IntakeLot } from "./asset-intake";

type Props = {
  lots: IntakeLot[];
  activeKey: string;
  options: AssetFormOptions;
  // Serial → etiqueta del equipo que ya lo tiene.
  taken: Record<string, string>;
  onActivate: (key: string) => void;
  onAddLot: () => void;
  onRemoveSerial: (serial: string) => void;
};

export function IntakeLotsPanel({
  lots,
  activeKey,
  options,
  taken,
  onActivate,
  onAddLot,
  onRemoveSerial,
}: Props) {
  return (
    <>
      <ul className="grid gap-2">
        {lots.map((lot) => (
          <li
            key={lot.key}
            className={cn(
              "grid gap-2 rounded-xl border bg-background/40 p-3",
              lot.key === activeKey && "border-primary",
            )}
          >
            <button
              type="button"
              aria-pressed={lot.key === activeKey}
              onClick={() => onActivate(lot.key)}
              className="flex min-h-10 items-center justify-between gap-3 rounded-lg text-left text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="min-w-0 truncate">{lotName(lot, options)}</span>
              <span className="tabular-nums">{lot.serials.length}</span>
            </button>
            {lot.serials.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {lot.serials.map((serial) => (
                  <li
                    key={serial}
                    className={cn(
                      "flex max-w-full items-center gap-1 rounded-lg bg-muted pl-2 font-mono text-xs",
                      taken[serial] && "bg-destructive/10 text-destructive",
                    )}
                  >
                    <span className="truncate">
                      {serial}
                      {taken[serial] && ` · ya es ${taken[serial]}`}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 shrink-0"
                      aria-label={`Quitar el serial ${serial}`}
                      onClick={() => onRemoveSerial(serial)}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={onAddLot}
      >
        <Plus aria-hidden="true" />
        Otro modelo
      </Button>
    </>
  );
}

function lotName(lot: IntakeLot, options: AssetFormOptions): string {
  const label = (list: { id: string; label: string }[], id: string | null) =>
    list.find((o) => o.id === id)?.label;
  const parts = [
    label(options.categories, lot.categoryId),
    label(options.brands, lot.brandId),
    lot.model.trim(),
  ].filter(Boolean);
  return parts.join(" · ") || "Elige la categoría";
}
