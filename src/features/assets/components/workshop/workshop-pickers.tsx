// src/features/assets/components/workshop/workshop-pickers.tsx
// Elige los dos equipos y el almacén de la mesa de taller; la elección vive en la URL (?a=&b=&w=) para que
// la mesa se pueda compartir o recargar (AGENTS.md §2.12).
"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import type { WorkshopBoard } from "../../types";

type Props = Pick<WorkshopBoard, "assetOptions" | "warehouseOptions">;

export function WorkshopPickers({ assetOptions, warehouseOptions }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(key: "a" | "b" | "w", value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next.toString()}`);
  }

  const asset = (key: "a" | "b", label: string) => (
    <div className="grid gap-1.5">
      <Label
        htmlFor={`taller-${key}`}
        className="text-[13px] font-normal text-muted-foreground"
      >
        {label}
      </Label>
      <CatalogCombobox
        id={`taller-${key}`}
        options={assetOptions}
        value={params.get(key)}
        onChange={(value) => set(key, value)}
        placeholder="Etiqueta, modelo o persona"
        clearable
      />
    </div>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {asset("a", "Equipo 1")}
      {asset("b", "Equipo 2")}
      <div className="grid gap-1.5">
        <Label
          htmlFor="taller-w"
          className="text-[13px] font-normal text-muted-foreground"
        >
          Bandeja de piezas sueltas
        </Label>
        <OptionSelect
          id="taller-w"
          value={params.get("w")}
          options={warehouseOptions}
          emptyLabel="Sin bandeja"
          onValueChange={(value) => set("w", value)}
        />
      </div>
    </div>
  );
}
