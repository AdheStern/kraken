// src/features/assets/components/use-asset-action.ts
// Estado común de una acción sobre un equipo: pendiente, error del servidor y refresco al terminar bien.
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/lib/action-result";

export function useAssetAction() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run<T>(
    action: () => Promise<ActionResult<T>>,
  ): Promise<boolean> {
    setIsPending(true);
    setError(null);
    const result = await action();
    setIsPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return false;
    }
    router.refresh();
    return true;
  }

  return { run, isPending, error };
}
