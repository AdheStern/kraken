// src/features/dashboards/components/count-bars.tsx
// Conteos de una sola serie como barras horizontales de un solo tono, con la cifra escrita al lado: se leen sin
// depender del color y sin leyenda (AGENTS.md §6). Las barras arrancan del mismo borde y terminan redondeadas.
import type { Count } from "@/domain/dashboards/asset-fleet";

type Props = { title: string; counts: Count[]; unit: [string, string] };

export function CountBars({ title, counts, unit }: Props) {
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <section className="kr-solid rounded-xl p-4" aria-label={title}>
      <h2 className="mb-3 text-sm font-medium">{title}</h2>
      {counts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin equipos todavía.</p>
      ) : (
        <ul className="grid gap-2 text-sm">
          {counts.map((c) => (
            <li
              key={c.label}
              className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2"
              title={`${c.label}: ${c.count} ${c.count === 1 ? unit[0] : unit[1]}`}
            >
              <span className="truncate text-muted-foreground">{c.label}</span>
              <span className="h-2.5 rounded-r-full bg-muted/50">
                <span
                  className="block h-full rounded-r-full bg-primary"
                  style={{ width: `${(c.count / max) * 100}%` }}
                />
              </span>
              <span className="text-right font-medium tabular-nums">
                {c.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
