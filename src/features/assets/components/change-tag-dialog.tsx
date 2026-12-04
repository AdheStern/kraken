// src/features/assets/components/change-tag-dialog.tsx
// TI corrige la etiqueta de un equipo con motivo; la anterior queda en su historial y no se reutiliza
// (AGENTS.md §2.12, decisión 2026-12-04).
"use client";

import { LoaderCircle, Tag } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseAssetTag } from "@/domain/assets/parse-asset-tag";
import { changeAssetTag } from "../actions/change-asset-tag";
import { useAssetAction } from "./use-asset-action";

export function ChangeTagDialog({
  assetId,
  tag,
}: {
  assetId: string;
  tag: string;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();
  const parsed = parseAssetTag(value);

  async function confirm() {
    if (await run(() => changeAssetTag({ assetId, tag: value, reason }))) {
      setOpen(false);
      setValue("");
      setReason("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Tag aria-hidden="true" />
        Etiqueta
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cambiar la etiqueta de {tag}</DialogTitle>
          <DialogDescription>
            Úsalo para que coincida con la etiqueta física. {tag} queda en el
            historial del equipo y no se vuelve a usar.
          </DialogDescription>
        </DialogHeader>
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          <span>
            Etiqueta nueva
            <RequiredMark />
          </span>
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="DIMA-00123 o solo 123"
            autoComplete="off"
          />
          {value.trim() && (
            <span aria-live="polite">
              {parsed
                ? `Quedará como ${parsed}.`
                : "Escribe la etiqueta como DIMA-00123 o solo el número."}
            </span>
          )}
        </Label>
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          <span>
            Motivo
            <RequiredMark />
          </span>
          <Textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="La etiqueta física dice otro número…"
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
            disabled={isPending || !parsed || reason.trim().length < 3}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Cambiar etiqueta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
