// src/features/assets/components/device-link/link-device-dialog.tsx
// Enlaza a mano un dispositivo de Intune o Entra con su equipo (AGENTS.md §2.12). Solo TI. La ficha se completa en
// la próxima sincronización, y el aviso lo dice.
"use client";

import { Link2, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { linkUnlinkedDevice } from "../../actions/link-unlinked-device";
import type {
  LinkableAssetOption,
  UnlinkedDeviceRow,
} from "../../unlinked-device-types";

type Props = { device: UnlinkedDeviceRow; assets: LinkableAssetOption[] };

export function LinkDeviceDialog({ device, assets }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [assetId, setAssetId] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedTag, setLinkedTag] = useState<string | null>(null);
  const source = device.source === "INTUNE" ? "Intune" : "Entra";
  const name = device.deviceName ?? device.serial ?? "este dispositivo";

  async function confirm() {
    if (!assetId) return;
    setIsPending(true);
    setError(null);
    const result = await linkUnlinkedDevice({
      unlinkedId: device.id,
      assetId,
    });
    setIsPending(false);
    if (result.ok) setLinkedTag(result.data.tag);
    else setError(result.error.message);
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    // POR QUÉ: refrescar recién al cerrar; antes, la fila desaparece y se lleva el aviso de éxito.
    if (!next && linkedTag) router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Link2 aria-hidden="true" />
        Enlazar
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enlazar {name}</DialogTitle>
          <DialogDescription>
            Desde ahora {source} se sigue por su id, aunque cambie de nombre.
          </DialogDescription>
        </DialogHeader>
        {linkedTag ? (
          <output className="block rounded-lg bg-success/10 px-3 py-2 text-sm">
            Enlazado a {linkedTag}. Su ficha de TI se completa con {source} en
            la próxima sincronización (cada noche a las 03:00).
          </output>
        ) : (
          <div className="grid gap-1.5 text-[13px] text-muted-foreground">
            <Label htmlFor={`link-${device.id}`} className="font-normal">
              <span>
                Equipo
                <RequiredMark />
              </span>
            </Label>
            <CatalogCombobox
              id={`link-${device.id}`}
              options={assets}
              value={assetId}
              onChange={setAssetId}
              placeholder="Busca por etiqueta, nombre o serial"
            />
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          {linkedTag ? (
            <Button onClick={() => changeOpen(false)}>Listo</Button>
          ) : (
            <Button onClick={confirm} disabled={isPending || !assetId}>
              {isPending && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Enlazar equipo
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
