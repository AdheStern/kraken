// src/features/hours/components/hour-bag-ring.tsx
// Anillo de consumo de una bolsa sobre el anillo de avance común: tono por riesgo y pista punteada si terminó.
import { ProgressRing, type RingTone } from "@/components/progress-ring";
import type { BagStatus } from "@/generated/prisma/enums";
import type { BagSummary } from "../types";

// REGLA: el coral es solo de la mascota; el riesgo usa los tokens de estado (DESIGN.md, "The Coral Is the Kraken Rule").
export function bagTone(
  bag: Pick<BagSummary, "status" | "riskReasons">,
): RingTone {
  if (bag.status === "VENCIDA" || bag.status === "CERRADA") return "muted";
  if (bag.status === "AGOTADA") return "destructive";
  return bag.riskReasons.includes("CONSUMO") ? "warning" : "primary";
}

type Props = {
  pct: number;
  status: BagStatus;
  tone: RingTone;
  size?: "sm" | "lg";
  className?: string;
};

export function HourBagRing({ pct, status, ...props }: Props) {
  return (
    <ProgressRing
      pct={pct}
      label={`${pct}% consumido`}
      isEnded={status === "VENCIDA" || status === "CERRADA"}
      {...props}
    />
  );
}
