// src/features/assets/components/edit-purchase-dialog.tsx
// Registra fecha y costo de compra y garantía de un equipo (AGENTS.md §2.12). Solo Administración y el GG; el costo
// es dato de costo y nunca llega a quien no lo ve (regla 12).
"use client";

import { LoaderCircle, Pencil } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { updateAssetPurchase } from "../actions/update-asset-purchase";
import type { AssetDetail } from "../types";
import { useAssetAction } from "./use-asset-action";

type Props = {
  asset: Pick<
    AssetDetail,
    "id" | "tag" | "purchasedOn" | "warrantyUntil" | "purchaseCostUsd"
  >;
};

export function EditPurchaseDialog({ asset }: Props) {
  const [open, setOpen] = useState(false);
  const [purchasedOn, setPurchasedOn] = useState(asset.purchasedOn ?? "");
  const [warrantyUntil, setWarrantyUntil] = useState(asset.warrantyUntil ?? "");
  const [cost, setCost] = useState(asset.purchaseCostUsd ?? "");
  const { run, isPending, error } = useAssetAction();

  async function save() {
    const input = {
      assetId: asset.id,
      purchasedOn: purchasedOn || null,
      warrantyUntil: warrantyUntil || null,
      purchaseCostUsd: cost.trim().replace(",", ".") || null,
    };
    if (await run(() => updateAssetPurchase(input))) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="ghost" />}>
        <Pencil aria-hidden="true" />
        Editar
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Datos de compra de {asset.tag}</DialogTitle>
        </DialogHeader>
        <FormField label="Fecha de compra" htmlFor="compra-fecha">
          <DatePicker
            id="compra-fecha"
            value={purchasedOn}
            onChange={setPurchasedOn}
            clearable
          />
        </FormField>
        <FormField label="Costo de compra ($us)" htmlFor="compra-costo">
          <Input
            id="compra-costo"
            inputMode="decimal"
            placeholder="1250.00"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </FormField>
        <FormField label="Garantía hasta" htmlFor="compra-garantia">
          <DatePicker
            id="compra-garantia"
            value={warrantyUntil}
            onChange={setWarrantyUntil}
            clearable
          />
        </FormField>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button onClick={save} disabled={isPending}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
