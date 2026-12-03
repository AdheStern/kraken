// src/features/assets/components/transfers/new-transfer-dialog.tsx
// Arma y envía un traspaso: almacén de origen y de destino y, con casillas, los equipos y piezas sueltas que viajan
// (AGENTS.md §2.12). Solo TI.
"use client";

import { LoaderCircle, Truck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OptionSelect } from "@/components/ui/option-select";
import { sendAssetTransfer } from "../../actions/send-asset-transfer";
import type { TransferOptions } from "../../types";
import { RequiredField } from "../required-field";
import { useAssetAction } from "../use-asset-action";

export function NewTransferDialog({ options }: { options: TransferOptions }) {
  const [open, setOpen] = useState(false);
  const [originId, setOriginId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const { run, isPending, error } = useAssetAction();
  const items = options.items.filter((i) => i.warehouseId === originId);

  function toggle(id: string, on: boolean) {
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function send() {
    if (!originId || !destinationId) return;
    const picked = items.filter((i) => chosen.has(i.id));
    const input = {
      originId,
      destinationId,
      assetIds: picked.filter((i) => i.kind === "ASSET").map((i) => i.id),
      componentIds: picked
        .filter((i) => i.kind === "COMPONENT")
        .map((i) => i.id),
      notes: "",
    };
    if (await run(() => sendAssetTransfer(input))) {
      setOpen(false);
      setChosen(new Set());
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Truck aria-hidden="true" />
        Nuevo traspaso
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enviar a otro almacén</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <RequiredField id="tr-origin" label="Desde">
            <OptionSelect
              id="tr-origin"
              value={originId}
              options={options.warehouses}
              onValueChange={(v) => {
                setOriginId(v);
                setChosen(new Set());
              }}
            />
          </RequiredField>
          <RequiredField id="tr-dest" label="Hacia">
            <OptionSelect
              id="tr-dest"
              value={destinationId}
              options={options.warehouses.filter((w) => w.id !== originId)}
              onValueChange={setDestinationId}
            />
          </RequiredField>
        </div>
        <fieldset className="grid max-h-64 gap-1.5 overflow-y-auto rounded-lg border border-border/60 p-3 text-sm">
          <legend className="px-1 text-[13px] text-muted-foreground">
            Qué viaja ({chosen.size})
          </legend>
          {items.length === 0 && (
            <p className="text-muted-foreground">
              {originId
                ? "Ese almacén no tiene equipos ni piezas sueltas."
                : "Elige primero el almacén de origen."}
            </p>
          )}
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <Checkbox
                id={`tr-item-${item.id}`}
                checked={chosen.has(item.id)}
                onCheckedChange={(on) => toggle(item.id, on === true)}
              />
              <label
                htmlFor={`tr-item-${item.id}`}
                className={
                  item.kind === "ASSET"
                    ? "font-medium"
                    : "text-muted-foreground"
                }
              >
                {item.label}
              </label>
            </div>
          ))}
        </fieldset>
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
            onClick={send}
            disabled={
              isPending || !originId || !destinationId || chosen.size === 0
            }
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
