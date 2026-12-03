// src/features/assets/components/disposals/request-disposal-dialog.tsx
// TI pide la baja de un equipo que está en un almacén, con motivo; la aprueba Administración (AGENTS.md §2.12).
"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { requestAssetDisposal } from "../../actions/request-asset-disposal";
import { RequiredField } from "../required-field";
import { useAssetAction } from "../use-asset-action";

export function RequestDisposalDialog({
  assetId,
  tag,
}: {
  assetId: string;
  tag: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();

  async function send() {
    if (await run(() => requestAssetDisposal({ assetId, reason })))
      setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="ghost" />}>
        <Trash2 aria-hidden="true" />
        Pedir baja
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Baja de {tag}</DialogTitle>
          <DialogDescription>
            Rescata antes las piezas que sirvan con la mesa de taller. La baja
            la aprueba Administración.
          </DialogDescription>
        </DialogHeader>
        <RequiredField id="baja-motivo" label="Motivo">
          <Textarea
            id="baja-motivo"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Placa dañada, sin repuesto…"
          />
        </RequiredField>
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
            disabled={isPending || reason.trim().length < 5}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Pedir baja
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
