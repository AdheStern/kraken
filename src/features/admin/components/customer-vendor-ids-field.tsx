// src/features/admin/components/customer-vendor-ids-field.tsx
// IDs que cada fabricante le da al cliente (Smart Account de Cisco, tenant de Microsoft…): una fila por ID con su
// tecnología del catálogo, una etiqueta opcional y el ID (decisión 2026-11-30).
"use client";

import { Plus, Trash2 } from "lucide-react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_VENDOR_IDS } from "../schemas/vendor-ids-schema";
import type { CustomerFormOptions } from "../types";

// POR QUÉ: la clave solo vive en el navegador, para que React no confunda filas al quitar una del medio.
export type VendorIdDraft = {
  key: string;
  technologyId: string | null;
  label: string;
  value: string;
};

type Props = {
  rows: VendorIdDraft[];
  onChange: (rows: VendorIdDraft[]) => void;
  technologies: CustomerFormOptions["technologies"];
  readOnly?: boolean;
};

export function CustomerVendorIdsField({
  rows,
  onChange,
  technologies,
  readOnly,
}: Props) {
  const update = (key: string, patch: Partial<VendorIdDraft>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <fieldset className="grid gap-2 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">
        IDs de cliente por fabricante
      </legend>
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {readOnly
            ? "Sin IDs de fabricante registrados."
            : "Sin IDs. Agrega el que le dio Cisco, HPE, Microsoft u otro fabricante del catálogo."}
        </p>
      )}
      {rows.map((row, index) => (
        <div
          key={row.key}
          className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,10rem)_minmax(0,1fr)_auto] sm:border-0 sm:p-0"
        >
          <CatalogCombobox
            options={technologies.filter(
              (t) => t.isActive || t.id === row.technologyId,
            )}
            value={row.technologyId}
            onChange={(technologyId) => update(row.key, { technologyId })}
            placeholder="Tecnología"
            disabled={readOnly}
            inputProps={{ "aria-label": `Tecnología del ID ${index + 1}` }}
          />
          <Input
            aria-label={`Etiqueta del ID ${index + 1}`}
            placeholder="Tenant, Smart Account…"
            maxLength={40}
            value={row.label}
            onChange={(e) => update(row.key, { label: e.target.value })}
          />
          <Input
            aria-label={`ID ${index + 1}`}
            placeholder="ID de cliente"
            maxLength={200}
            value={row.value}
            onChange={(e) => update(row.key, { value: e.target.value })}
          />
          {!readOnly && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Quitar el ID ${index + 1}`}
              onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </div>
      ))}
      {!readOnly && rows.length < MAX_VENDOR_IDS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => onChange([...rows, newVendorIdDraft()])}
        >
          <Plus aria-hidden="true" />
          Agregar ID
        </Button>
      )}
    </fieldset>
  );
}

let draftSeq = 0;

export function newVendorIdDraft(
  init?: Omit<VendorIdDraft, "key">,
): VendorIdDraft {
  return {
    key: `vendor-id-${++draftSeq}`,
    technologyId: init?.technologyId ?? null,
    label: init?.label ?? "",
    value: init?.value ?? "",
  };
}
