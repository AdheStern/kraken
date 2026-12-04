// src/features/assets/components/condition-badge.tsx
// Condición física de un equipo o pieza (AGENTS.md §2.12, decisión 2026-12-04): texto y color por gravedad; el
// texto siempre acompaña al color.
import { Badge } from "@/components/ui/badge";
import type { AssetCondition } from "@/domain/assets/asset-condition";
import { cn } from "@/lib/utils";
import { CONDITION_LABELS } from "../condition-labels";

const TONES: Record<AssetCondition, string> = {
  BUENO: "bg-success/15 text-success",
  DANO_LEVE: "bg-warning/10 text-warning",
  DANO_MODERADO: "bg-warning/20 text-warning",
  DANO_GRAVE: "bg-destructive/10 text-destructive",
  INOPERATIVO: "bg-destructive text-white",
};

export function ConditionBadge({
  condition,
  className,
}: {
  condition: AssetCondition;
  className?: string;
}) {
  return (
    <Badge variant="secondary" className={cn(TONES[condition], className)}>
      {CONDITION_LABELS[condition]}
    </Badge>
  );
}
