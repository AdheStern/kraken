// src/features/assets/components/edit-it-profile-dialog.tsx
// Edita la ficha de TI de un equipo; lo que cambie queda en su historial con el antes y el después
// (AGENTS.md §2.12). Solo TI. Lo que trae Intune o Entra queda de solo lectura.
"use client";

import { LoaderCircle, Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
import { toReadOnlyProfileFields } from "@/domain/assets/device-sync/read-only-profile-fields";
import { updateAssetItProfile } from "../actions/update-asset-it-profile";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";
import type { ItProfileView, ItSyncView } from "../types";
import { ItProfileFields } from "./it-profile-fields";
import { useAssetAction } from "./use-asset-action";

type Props = {
  assetId: string;
  tag: string;
  profile: ItProfileView;
  source: ItSyncView["source"];
};

const SOURCE_HINT = {
  INTUNE:
    "Nombre, sistema, dominio, cifrado y antivirus vienen de Intune; se actualizan cada noche.",
  ENTRA: "Nombre, sistema y dominio vienen de Entra; se actualizan cada noche.",
  MANUAL: undefined,
};

export function EditItProfileDialog({ assetId, tag, profile, source }: Props) {
  const readOnly = toReadOnlyProfileFields(source);
  const [open, setOpen] = useState(false);
  const { run, isPending, error } = useAssetAction();
  // POR QUÉ: reutiliza los campos del alta, que viven bajo itProfile; el resto del alta no se usa aquí.
  const form = useForm<RegisterAssetInput>({
    defaultValues: { itProfile: profile },
  });

  async function save(values: RegisterAssetInput) {
    const next = { ...profile, ...values.itProfile };
    for (const key of readOnly) Object.assign(next, { [key]: profile[key] });
    if (await run(() => updateAssetItProfile({ assetId, profile: next })))
      setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset({ itProfile: profile });
      }}
    >
      <DialogTrigger render={<Button size="sm" variant="ghost" />}>
        <Pencil aria-hidden="true" />
        Editar
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Ficha de TI de {tag}</DialogTitle>
          <DialogDescription>
            Cada cambio queda en el historial del equipo, con lo que había
            antes.
          </DialogDescription>
        </DialogHeader>
        <form
          id="ficha-ti-form"
          onSubmit={form.handleSubmit(save)}
          className="grid gap-4"
        >
          <ItProfileFields
            form={form}
            readOnly={readOnly}
            readOnlyHint={SOURCE_HINT[source]}
          />
          <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
            Notas
            <Textarea rows={2} {...form.register("itProfile.notes")} />
          </Label>
        </form>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="submit" form="ficha-ti-form" disabled={isPending}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar ficha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
