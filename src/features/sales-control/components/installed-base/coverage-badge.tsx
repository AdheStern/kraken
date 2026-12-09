// src/features/sales-control/components/installed-base/coverage-badge.tsx
// Estado de la vigencia de una línea de la base instalada, con los días que faltan (decisión 2026-12-09).
import { Badge } from "@/components/ui/badge";
import type { CoverageState } from "@/domain/sales-control/installed-base";
import { formatTypedDate } from "@/lib/parse-typed-date";
import { cn } from "@/lib/utils";

type Props = CoverageState & { coverageStart: string | null };

export function CoverageBadge({ status, daysLeft, coverageStart }: Props) {
  if (status === "VENCIDO") return <Badge variant="destructive">Vencido</Badge>;
  if (status === "SIN_VIGENCIA")
    return <Badge variant="outline">Sin vigencia</Badge>;
  if (status === "POR_INICIAR")
    return (
      <Badge variant="outline">
        Inicia el {formatTypedDate(coverageStart ?? "")}
      </Badge>
    );
  return (
    <Badge
      variant="secondary"
      className={cn(status === "POR_VENCER" && "bg-warning/15 text-warning")}
    >
      {status === "POR_VENCER"
        ? daysLeft === 0
          ? "Vence hoy"
          : `Vence en ${daysLeft} d`
        : "Vigente"}
    </Badge>
  );
}
