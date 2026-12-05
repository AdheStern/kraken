// src/features/assets/components/asset-pieces-fields.tsx
// Piezas de un equipo en el alta: una fila por pieza con su tipo, marca, modelo, capacidad y serial; cada tipo hasta
// el máximo de su ranura en la categoría (AGENTS.md §2.12). El servidor vuelve a validar las ranuras.
"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  Controller,
  type UseFormReturn,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import type { PieceBrandMark } from "../device-scan/use-device-scan";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";
import type { SlotOption } from "../types";

type Props = {
  form: UseFormReturn<RegisterAssetInput>;
  slots: SlotOption[];
  brands: { id: string; label: string }[];
  // Marcas leídas por el script que no están en el catálogo.
  scannedBrands?: PieceBrandMark[];
};

export function AssetPiecesFields({
  form,
  slots,
  brands,
  scannedBrands = [],
}: Props) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "components",
  });
  // TRAMPA: con el React Compiler, form.watch() no vuelve a renderizar; useWatch sí.
  const pieces = useWatch({ control: form.control, name: "components" }) ?? [];
  const used = (typeId: string) =>
    pieces.filter((p) => p.componentTypeId === typeId).length;
  const free = slots.filter((s) => used(s.componentTypeId) < s.maxCount);
  const typeOptions = slots.map((s) => ({
    id: s.componentTypeId,
    label: s.typeName,
  }));

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium">Piezas</legend>
      <p className="text-xs text-muted-foreground">
        Registra cada pieza con su serial para seguirla si pasa a otro equipo.
      </p>
      {fields.map((field, index) => {
        const typeId = pieces[index]?.componentTypeId;
        const slot = slots.find((s) => s.componentTypeId === typeId);
        const mark = missingBrand(scannedBrands, pieces[index]);
        return (
          <div key={field.id} className="grid gap-1">
            <div className="grid items-end gap-2 sm:grid-cols-[1.35fr_1.1fr_1.1fr_0.6fr_1fr_auto]">
              <Controller
                control={form.control}
                name={`components.${index}.componentTypeId`}
                render={({ field: f }) => (
                  <OptionSelect
                    aria-label="Tipo de pieza"
                    value={f.value || null}
                    options={typeOptions}
                    onValueChange={(v) => f.onChange(v ?? "")}
                  />
                )}
              />
              <Controller
                control={form.control}
                name={`components.${index}.brandId`}
                render={({ field: f }) => (
                  <OptionSelect
                    aria-label="Marca de la pieza"
                    value={f.value ?? null}
                    options={brands}
                    emptyLabel="Sin marca"
                    onValueChange={f.onChange}
                  />
                )}
              />
              <Input
                aria-label="Modelo"
                placeholder="Modelo"
                {...form.register(`components.${index}.model`)}
              />
              <Input
                aria-label="Capacidad en GB"
                placeholder="GB"
                inputMode="numeric"
                disabled={!slot?.hasCapacity}
                {...form.register(`components.${index}.capacityGb`, {
                  setValueAs: (v) =>
                    v === "" || v === null ? null : Number(v),
                })}
              />
              <Input
                aria-label="Serial de la pieza"
                placeholder="Serial"
                {...form.register(`components.${index}.serial`)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Quitar pieza"
                onClick={() => remove(index)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
            {mark && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Marca leída: «{mark}», no está en el catálogo. Elige la que
                corresponde o pide al administrador del sistema que la agregue.
              </p>
            )}
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={free.length === 0}
        onClick={() =>
          append({
            componentTypeId: free[0]?.componentTypeId ?? "",
            brandId: null,
            model: "",
            capacityGb: null,
            serial: "",
          })
        }
      >
        <Plus aria-hidden="true" />
        Agregar pieza
      </Button>
    </fieldset>
  );
}

type PieceRow = NonNullable<RegisterAssetInput["components"]>[number];

// La marca leída se muestra mientras la fila siga siendo esa pieza (tipo, modelo y serial) y no tenga marca.
function missingBrand(
  marks: readonly PieceBrandMark[],
  row: PieceRow | undefined,
): string | null {
  if (!row || row.brandId) return null;
  const found = marks.find(
    (m) =>
      m.componentTypeId === row.componentTypeId &&
      m.model === (row.model ?? "") &&
      m.serial === (row.serial ?? ""),
  );
  return found?.brandName ?? null;
}
