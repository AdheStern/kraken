// src/features/tickets/components/canned-responses/canned-response-active-button.tsx
// Da de baja o reactiva una respuesta predefinida; una de baja ya no se ofrece al comentar.
"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setCannedResponseActive } from "../../actions/set-canned-response-active";

export function CannedResponseActiveButton({
  id,
  isActive,
}: {
  id: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = () =>
    startTransition(async () => {
      const result = await setCannedResponseActive({ id, isActive: !isActive });
      if (!result.ok) return setError(result.error.message);
      setError(null);
      router.refresh();
    });
  return (
    <div className="flex items-center gap-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button variant="outline" size="sm" onClick={toggle} disabled={isPending}>
        {isActive ? "Dar de baja" : "Reactivar"}
      </Button>
    </div>
  );
}
