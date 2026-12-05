// src/features/assets/components/new-asset-form.tsx
// Alta de un activo: categoría, ciudad, datos del equipo, ficha de TI y piezas según las ranuras de la
// categoría (AGENTS.md §2.12), a mano o desde el QR del script de registro. Al crearlo vuelve al listado; el mismo zod valida aquí y en la action.
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFormState, useWatch } from "react-hook-form";
import { useMarkCreated } from "@/components/forms/fresh-after-create";
import { Button } from "@/components/ui/button";
import { registerAsset } from "../actions/register-asset";
import { useDeviceScan } from "../device-scan/use-device-scan";
import {
  type RegisterAssetInput,
  registerAssetSchema,
} from "../schemas/register-asset-schema";
import type { AssetFormOptions } from "../types";
import { AssetMainFields } from "./asset-main-fields";
import { AssetPiecesFields } from "./asset-pieces-fields";
import { DeviceScanPanel } from "./device-scan-panel";
import { ItProfileFields } from "./it-profile-fields";

const EMPTY: RegisterAssetInput = {
  categoryId: "",
  cityId: "",
  brandId: null,
  model: "",
  serial: "",
  purchasedOn: null,
  warrantyUntil: null,
  components: [],
};

export function NewAssetForm({ options }: { options: AssetFormOptions }) {
  const router = useRouter();
  const markCreated = useMarkCreated();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<RegisterAssetInput>({
    resolver: zodResolver(registerAssetSchema),
    defaultValues: { ...EMPTY, cityId: options.cities[0]?.id ?? "" },
  });
  const { isSubmitting } = useFormState({ control: form.control });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const category = options.categories.find((c) => c.id === categoryId);
  const scan = useDeviceScan(form, options);

  async function onSubmit(values: RegisterAssetInput) {
    setServerError(null);
    const result = await registerAsset({
      ...values,
      capacityGb: category?.hasCapacity ? values.capacityGb : null,
      components: (values.components ?? []).filter(hasData),
    });
    if (!result.ok) return setServerError(result.error.message);
    markCreated();
    router.push(`/activos?q=${encodeURIComponent(result.data.tag)}`);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
      <DeviceScanPanel state={scan.state} onRead={scan.read} />
      <AssetMainFields
        form={form}
        options={options}
        hasCapacity={category?.hasCapacity ?? false}
        scannedBrand={scan.state.mainBrand}
      />
      {category?.hasItProfile && <ItProfileFields form={form} />}
      {category && category.slots.length > 0 && (
        <AssetPiecesFields
          form={form}
          slots={category.slots}
          brands={options.brands}
          scannedBrands={scan.state.pieceBrands}
        />
      )}
      {serverError && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Registrar activo
        </Button>
      </div>
    </form>
  );
}

type PieceRow = NonNullable<RegisterAssetInput["components"]>[number];

// POR QUÉ: el alta arma una fila por ranura; las que quedan sin datos no son piezas.
function hasData(piece: PieceRow): boolean {
  return Boolean(
    piece.model?.trim() ||
      piece.serial?.trim() ||
      piece.brandId ||
      piece.capacityGb,
  );
}
