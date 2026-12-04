// src/features/assets/components/assign-asset-dialog.tsx
// Entrega un equipo del almacén a una persona, con motivo opcional (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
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
import { Textarea } from "@/components/ui/textarea";
import { assignAsset } from "../actions/assign-asset";
import type { AssignmentOptions } from "../types";
import { useAssetAction } from "./use-asset-action";

type Props = {
  assetId: string;
  tag: string;
  people: AssignmentOptions["people"];
  // Daño grave (§2.12): se entrega igual, pero se ve antes de confirmar.
  warning?: string | null;
};

export function AssignAssetDialog({ assetId, tag, people, warning }: Props) {
  const [open, setOpen] = useState(false);
  const [custodianId, setCustodianId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();

  async function confirm() {
    if (!custodianId) return;
    if (await run(() => assignAsset({ assetId, custodianId, reason })))
      setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <UserRoundPlus aria-hidden="true" />
        Entregar
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Entregar {tag}</DialogTitle>
          <DialogDescription>
            Sale del almacén y queda a nombre de la persona, con sus piezas. Le
            llega un aviso para que confirme que lo recibió.
          </DialogDescription>
        </DialogHeader>
        {warning && (
          <p className="rounded-lg bg-warning/15 px-3 py-2 text-sm text-warning">
            {warning}
          </p>
        )}
        <div className="grid gap-1.5 text-[13px] text-muted-foreground">
          <Label htmlFor="assign-person" className="font-normal">
            <span>
              Persona
              <RequiredMark />
            </span>
          </Label>
          <CatalogCombobox
            id="assign-person"
            options={people}
            value={custodianId}
            onChange={setCustodianId}
            placeholder="Busca por nombre"
          />
        </div>
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          Motivo (opcional)
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ingreso de personal"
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
          <Button onClick={confirm} disabled={isPending || !custodianId}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Entregar equipo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
