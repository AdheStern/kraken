// src/features/assets/components/change-condition-dialog.tsx
// TI cambia la condición física de un equipo o una pieza con motivo; queda en su historial (AGENTS.md §2.12).
"use client";

import { HeartPulse, LoaderCircle } from "lucide-react";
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
import {
  ASSET_CONDITIONS,
  type AssetCondition,
} from "@/domain/assets/asset-condition";
import { changeAssetCondition } from "../actions/change-asset-condition";
import { CONDITION_LABELS } from "../condition-labels";
import { useAssetAction } from "./use-asset-action";

type Props = {
  target: { assetId: string } | { componentId: string };
  label: string;
  current: AssetCondition;
};

export function ChangeConditionDialog({ target, label, current }: Props) {
  const [open, setOpen] = useState(false);
  const [condition, setCondition] = useState<AssetCondition | null>(null);
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();
  const options = ASSET_CONDITIONS.filter((c) => c !== current).map((c) => ({
    id: c,
    label: CONDITION_LABELS[c],
  }));

  async function confirm() {
    if (!condition) return;
    if (await run(() => changeAssetCondition({ target, condition, reason }))) {
      setOpen(false);
      setCondition(null);
      setReason("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <HeartPulse aria-hidden="true" />
        Condición
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Condición de {label}</DialogTitle>
          <DialogDescription>
            Hoy está en «{CONDITION_LABELS[current]}». El cambio queda en su
            historial con el motivo. Un equipo inoperativo no se puede entregar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5 text-[13px] text-muted-foreground">
          <Label htmlFor="condition-value" className="font-normal">
            <span>
              Nueva condición
              <RequiredMark />
            </span>
          </Label>
          <OptionSelect
            id="condition-value"
            options={options}
            value={condition}
            onValueChange={(v) => setCondition(v as AssetCondition | null)}
            placeholder="Elige la condición"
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
            placeholder="Pantalla rayada, bisagra floja…"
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
            disabled={isPending || !condition || reason.trim().length < 3}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar condición
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
