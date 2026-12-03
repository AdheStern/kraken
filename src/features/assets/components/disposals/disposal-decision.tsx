// src/features/assets/components/disposals/disposal-decision.tsx
// Administración aprueba la baja de un equipo o la rechaza con motivo (AGENTS.md §2.12, decisión 2026-12-03).
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { decideAssetDisposal } from "../../actions/decide-asset-disposal";
import { useAssetAction } from "../use-asset-action";

export function DisposalDecision({ disposalId }: { disposalId: string }) {
  const [comment, setComment] = useState("");
  const { run, isPending, error } = useAssetAction();
  const decide = (approve: boolean) =>
    run(() => decideAssetDisposal({ disposalId, approve, comment }));
  return (
    <div className="grid gap-2">
      <Input
        aria-label="Motivo del rechazo"
        placeholder="Motivo, si la rechazas"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decide(true)} disabled={isPending}>
          Aprobar baja
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => decide(false)}
          disabled={isPending || comment.trim().length < 3}
        >
          Rechazar
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
