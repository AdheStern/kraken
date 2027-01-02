// src/features/assets/components/catalog/category-editor.tsx
// Edita un tipo de equipo: nombre, si lleva etiqueta o se cuenta por cantidad, si lleva ficha de TI y cuántas piezas
// de cada tipo admite (ranuras; 0 = no lleva) (AGENTS.md §2.12, decisión 2026-12-03). Solo TI.
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { upsertAssetCategory } from "../../actions/upsert-asset-category";
import type { AssetCatalogs } from "../../types";
import { useAssetAction } from "../use-asset-action";

type Category = AssetCatalogs["categories"][number];
type Props = {
  category: Category | null;
  types: AssetCatalogs["componentTypes"];
  onDone?: () => void;
};

export function CategoryEditor({ category, types, onDone }: Props) {
  const [name, setName] = useState(category?.name ?? "");
  const [byQuantity, setByQuantity] = useState(
    category?.tracking === "CANTIDAD",
  );
  const [hasItProfile, setHasItProfile] = useState(
    category?.hasItProfile ?? false,
  );
  const [hasCapacity, setHasCapacity] = useState(
    category?.hasCapacity ?? false,
  );
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [slots, setSlots] = useState<Record<string, string>>(
    Object.fromEntries(
      (category?.slots ?? []).map((s) => [
        s.componentTypeId,
        String(s.maxCount),
      ]),
    ),
  );
  const { run, isPending, error } = useAssetAction();

  async function save() {
    const input = {
      id: category?.id ?? null,
      name,
      tracking: byQuantity ? ("CANTIDAD" as const) : ("UNIDAD" as const),
      hasItProfile,
      hasCapacity: hasCapacity && !byQuantity,
      isActive,
      slots: Object.entries(slots)
        .map(([componentTypeId, max]) => ({
          componentTypeId,
          maxCount: Number(max),
        }))
        .filter((s) => s.maxCount > 0),
    };
    if (await run(() => upsertAssetCategory(input))) onDone?.();
  }

  const check = (
    id: string,
    label: string,
    value: boolean,
    set: (v: boolean) => void,
  ) => (
    <div className="flex items-center gap-2 text-sm">
      <Checkbox
        id={id}
        checked={value}
        onCheckedChange={(on) => set(on === true)}
      />
      <label htmlFor={id}>{label}</label>
    </div>
  );

  const key = category?.id ?? "nuevo";
  return (
    <div className="grid gap-3">
      <Input
        aria-label="Nombre del tipo de equipo"
        placeholder="Tablet"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex flex-wrap gap-4">
        {check(
          `${key}-qty`,
          "Se cuenta por cantidad (sin etiqueta)",
          byQuantity,
          setByQuantity,
        )}
        {check(`${key}-ti`, "Lleva ficha de TI", hasItProfile, setHasItProfile)}
        {!byQuantity &&
          check(
            `${key}-gb`,
            "Lleva capacidad (GB)",
            hasCapacity,
            setHasCapacity,
          )}
        {category && check(`${key}-on`, "Activo", isActive, setIsActive)}
      </div>
      {!byQuantity && (
        <fieldset className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          <legend className="mb-1 text-[13px] text-muted-foreground">
            Ranuras (0 = no lleva)
          </legend>
          {types.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-2 py-1 text-sm"
            >
              <label
                htmlFor={`${key}-slot-${t.id}`}
                className="min-w-0 break-words"
              >
                {t.name}
              </label>
              <Input
                id={`${key}-slot-${t.id}`}
                inputMode="numeric"
                className="h-8 w-14 shrink-0 text-right"
                value={slots[t.id] ?? "0"}
                onChange={(e) =>
                  setSlots((s) => ({ ...s, [t.id]: e.target.value }))
                }
              />
            </div>
          ))}
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        className="w-fit"
        onClick={save}
        disabled={isPending || name.trim().length < 2}
      >
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        {category ? "Guardar" : "Agregar tipo de equipo"}
      </Button>
    </div>
  );
}
