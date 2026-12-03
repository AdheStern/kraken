// src/features/assets/components/requests/new-asset-request-dialog.tsx
// Pide un equipo nuevo, un reemplazo o una devolución, para uno mismo o (el gerente) para alguien de su área
// (AGENTS.md §2.12). Reemplazo y devolución eligen un equipo a nombre de esa persona.
"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { createAssetRequest } from "../../actions/create-asset-request";
import type { RequestOptions } from "../../types";
import { RequiredField } from "../required-field";
import { useAssetAction } from "../use-asset-action";

type Kind = "NUEVO" | "REEMPLAZO" | "DEVOLUCION";

const KINDS = [
  { id: "NUEVO", label: "Un equipo nuevo" },
  { id: "REEMPLAZO", label: "Reemplazar un equipo" },
  { id: "DEVOLUCION", label: "Devolver un equipo" },
];

export function NewAssetRequestDialog({
  options,
  userId,
}: {
  options: RequestOptions;
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("NUEVO");
  const [beneficiaryId, setBeneficiaryId] = useState<string | null>(userId);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [assetId, setAssetId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const { run, isPending, error } = useAssetAction();
  const assets = options.heldAssets.filter(
    (a) => a.custodianId === beneficiaryId,
  );
  const subject = kind === "NUEVO" ? categoryId : assetId;

  async function send() {
    if (!beneficiaryId) return;
    const input = {
      kind,
      beneficiaryId,
      categoryId: kind === "NUEVO" ? categoryId : null,
      assetId: kind === "NUEVO" ? null : assetId,
      reason,
    };
    if (await run(() => createAssetRequest(input))) {
      setOpen(false);
      setReason("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" />
        Nueva solicitud
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pedir a TI</DialogTitle>
        </DialogHeader>
        <RequiredField id="req-kind" label="Qué necesitas">
          <OptionSelect
            id="req-kind"
            value={kind}
            options={KINDS}
            onValueChange={(v) => setKind((v as Kind) ?? "NUEVO")}
          />
        </RequiredField>
        {options.people.length > 1 && (
          <RequiredField id="req-for" label="Para quién">
            <OptionSelect
              id="req-for"
              value={beneficiaryId}
              options={options.people}
              onValueChange={(v) => {
                setBeneficiaryId(v);
                setAssetId(null);
              }}
            />
          </RequiredField>
        )}
        {kind === "NUEVO" ? (
          <RequiredField id="req-cat" label="Tipo de equipo">
            <OptionSelect
              id="req-cat"
              value={categoryId}
              options={options.categories}
              onValueChange={setCategoryId}
            />
          </RequiredField>
        ) : (
          <RequiredField id="req-asset" label="Equipo">
            <OptionSelect
              id="req-asset"
              value={assetId}
              options={assets}
              onValueChange={setAssetId}
              placeholder={
                assets.length === 0 ? "No tiene equipos a su nombre" : undefined
              }
            />
          </RequiredField>
        )}
        <RequiredField id="req-reason" label="Motivo">
          <Textarea
            id="req-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ingreso, falla, cambio de área…"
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
            disabled={
              isPending ||
              !beneficiaryId ||
              !subject ||
              reason.trim().length < 5
            }
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Enviar solicitud
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
