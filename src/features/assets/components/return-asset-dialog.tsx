// src/features/assets/components/return-asset-dialog.tsx
// Registra la devolución de un equipo a un almacén general, con motivo obligatorio (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle, Undo2 } from "lucide-react";
import { useState } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { returnAsset } from "../actions/return-asset";
import type { AssignmentOptions } from "../types";
import { useAssetAction } from "./use-asset-action";

type Props = {
  assetId: string;
  tag: string;
  holderName: string;
  warehouses: AssignmentOptions["warehouses"];
  // POR QUÉ: lo normal es que vuelva al almacén de la ciudad de quien lo tenía.
  defaultWarehouseId: string | null;
};

export function ReturnAssetDialog({
  assetId,
  tag,
  holderName,
  warehouses,
  defaultWarehouseId,
}: Props) {
  const [open, setOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState<string | null>(
    defaultWarehouseId,
  );
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();

  async function confirm() {
    if (!warehouseId) return;
    if (await run(() => returnAsset({ assetId, warehouseId, reason })))
      setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Undo2 aria-hidden="true" />
        Registrar devolución
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Devolución de {tag}</DialogTitle>
          <DialogDescription>
            {holderName} entrega el equipo con sus piezas; queda en el almacén
            que elijas.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5 text-[13px] text-muted-foreground">
          <Label htmlFor="return-warehouse" className="font-normal">
            <span>
              Almacén
              <RequiredMark />
            </span>
          </Label>
          <OptionSelect
            id="return-warehouse"
            value={warehouseId}
            options={warehouses}
            onValueChange={setWarehouseId}
          />
        </div>
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          <span>
            Motivo
            <RequiredMark />
          </span>
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Cambio de equipo, salida de la empresa…"
          />
        </Label>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            onClick={confirm}
            disabled={isPending || !warehouseId || reason.trim().length < 3}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Registrar devolución
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
