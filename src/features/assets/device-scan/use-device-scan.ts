// src/features/assets/device-scan/use-device-scan.ts
// Lee el texto del script de registro (QR o pegado), revisa que el serial no tenga ya un activo y llena el alta;
// recuerda las marcas que no están en el catálogo y los avisos para mostrarlos (AGENTS.md §2.12, decisión 2026-12-05).
"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { toDeviceDraft } from "@/domain/assets/device-scan/to-device-draft";
import { findAssetBySerial } from "../actions/find-asset-by-serial";
import { parseDeviceScan } from "../schemas/device-scan-schema";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";
import type { AssetFormOptions } from "../types";
import { toAssetFormValues } from "./to-asset-form-values";

// Pieza con una marca leída que no está en el catálogo; se reconoce por su tipo, modelo y serial.
export type PieceBrandMark = {
  componentTypeId: string;
  model: string;
  serial: string;
  brandName: string;
};

export type DeviceScanState = {
  duplicate: { id: string; tag: string; serial: string } | null;
  notes: string[];
  mainBrand: string | null;
  pieceBrands: PieceBrandMark[];
};

const EMPTY: DeviceScanState = {
  duplicate: null,
  notes: [],
  mainBrand: null,
  pieceBrands: [],
};

export function useDeviceScan(
  form: UseFormReturn<RegisterAssetInput>,
  options: AssetFormOptions,
) {
  const [state, setState] = useState<DeviceScanState>(EMPTY);

  async function apply(text: string) {
    const parsed = parseDeviceScan(text);
    if (!parsed.ok) return;
    const draft = toDeviceDraft(parsed.scan);
    if (draft.serial) {
      const found = await findAssetBySerial(draft.serial);
      if (found.ok && found.data)
        return setState({
          ...EMPTY,
          duplicate: { ...found.data, serial: draft.serial },
        });
    }
    const result = toAssetFormValues(draft, options, form.getValues("cityId"));
    form.reset(result.values);
    const rows = result.values.components ?? [];
    setState({
      duplicate: null,
      notes: result.notes,
      mainBrand: result.missingBrands.brandId ?? null,
      pieceBrands: rows.flatMap((row, index) => {
        const brandName = result.missingBrands[`components.${index}.brandId`];
        return brandName
          ? [
              {
                componentTypeId: row.componentTypeId,
                model: row.model ?? "",
                serial: row.serial ?? "",
                brandName,
              },
            ]
          : [];
      }),
    });
  }

  // Valida al instante para que la cámara diga si el código sirve; la consulta y el llenado siguen después.
  function read(text: string): { ok: boolean; message: string } {
    const parsed = parseDeviceScan(text);
    if (!parsed.ok) return { ok: false, message: parsed.message };
    void apply(text);
    return { ok: true, message: "Datos del equipo leídos." };
  }

  return { state, read };
}
