// src/features/tickets/components/coverage-diversions-notice.tsx
// Explica el trabajo que una bolsa no recibe por su vigencia y que pasa a la siguiente o queda sin bolsa; lo usan
// la pestaña Bolsas y el diálogo de cierre (AGENTS.md §2.4, §2.6; M6 del informe de Aranda).
import { formatMinutes } from "@/lib/format-minutes";
import type { TicketProjection } from "../types";

type Props = { projection: TicketProjection };

export function CoverageDiversionsNotice({ projection }: Props) {
  const { diversions, pendingMinutes } = projection;
  if (diversions.length === 0) return null;
  return (
    <div className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
      <p className="font-medium">Trabajo fuera de la vigencia de una bolsa</p>
      <ul className="mt-1 list-disc pl-5">
        {diversions.map((d) => (
          <li key={d.bagName}>
            {d.bagName}:{" "}
            {[
              d.beforeStartMinutes > 0 &&
                `${formatMinutes(d.beforeStartMinutes)} antes de su inicio (${toDay(d.startsOn)})`,
              d.afterEndMinutes > 0 &&
                `${formatMinutes(d.afterEndMinutes)} desde su vencimiento (${toDay(d.expiresOn)})`,
            ]
              .filter(Boolean)
              .join(" y ")}
            .
          </li>
        ))}
      </ul>
      <p className="mt-1">
        {pendingMinutes > 0
          ? `Ese tiempo pasa a la siguiente bolsa de la jerarquía; ${formatMinutes(pendingMinutes)} no caben en ninguna y quedarán pendientes sin bolsa. Suma una bolsa vigente antes de cerrar si corresponde.`
          : "Ese tiempo pasa a la siguiente bolsa de la jerarquía."}
      </p>
    </div>
  );
}

function toDay(date: string | null): string {
  if (!date) return "sin fecha";
  const [y, m, d] = date.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
