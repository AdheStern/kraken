// src/features/assets/components/intake/intake-lot-fields.tsx
// Datos comunes de unos equipos iguales: categoría, marca, modelo, capacidad, compra y garantía; se llenan una vez
// y valen para cada serial que se escanee (AGENTS.md §2.12).
"use client";

import { FormField } from "@/components/forms/form-field";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import type { AssetFormOptions } from "../../types";
import type { IntakeLot } from "./asset-intake";

type Props = {
  lot: IntakeLot;
  options: AssetFormOptions;
  onChange: (patch: Partial<IntakeLot>) => void;
};

export function IntakeLotFields({ lot, options, onChange }: Props) {
  const category = options.categories.find((c) => c.id === lot.categoryId);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label="Categoría"
        required
        htmlFor="intake-category"
        hint="Laptops y desktops se registran en «Nuevo activo», con sus piezas."
      >
        <OptionSelect
          id="intake-category"
          value={lot.categoryId || null}
          options={options.categories}
          onValueChange={(v) =>
            onChange({ categoryId: v ?? "", capacityGb: "" })
          }
        />
      </FormField>
      <FormField
        label="Marca"
        htmlFor="intake-brand"
        hint="Si falta, pídela al administrador del sistema."
      >
        <OptionSelect
          id="intake-brand"
          value={lot.brandId}
          options={options.brands}
          emptyLabel="Sin marca"
          onValueChange={(brandId) => onChange({ brandId: brandId || null })}
        />
      </FormField>
      <FormField label="Modelo" htmlFor="intake-model">
        <Input
          id="intake-model"
          value={lot.model}
          maxLength={80}
          placeholder="Evolve2 40"
          onChange={(e) => onChange({ model: e.target.value })}
        />
      </FormField>
      {category?.hasCapacity && (
        <FormField label="Capacidad (GB)" htmlFor="intake-capacity">
          <Input
            id="intake-capacity"
            inputMode="numeric"
            value={lot.capacityGb}
            onChange={(e) =>
              onChange({ capacityGb: e.target.value.replace(/\D/g, "") })
            }
          />
        </FormField>
      )}
      <FormField label="Fecha de compra" htmlFor="intake-purchased">
        <DatePicker
          id="intake-purchased"
          value={lot.purchasedOn}
          onChange={(purchasedOn) => onChange({ purchasedOn })}
          clearable
        />
      </FormField>
      <FormField label="Garantía hasta" htmlFor="intake-warranty">
        <DatePicker
          id="intake-warranty"
          value={lot.warrantyUntil}
          onChange={(warrantyUntil) => onChange({ warrantyUntil })}
          clearable
        />
      </FormField>
    </div>
  );
}
