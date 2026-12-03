// src/features/assets/components/holding-list.tsx
// Existencias de accesorios por cantidad, agrupadas por accesorio: cuántos hay en cada almacén y con cada persona
// (AGENTS.md §2.12).
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import type { HoldingRow } from "../types";

type Props = { rows: HoldingRow[]; emptyHint: string };

export function HoldingList({ rows, emptyHint }: Props) {
  if (rows.length === 0)
    return (
      <KrakenEmpty title="No hay accesorios a la vista.">
        {emptyHint}
      </KrakenEmpty>
    );
  const groups = Map.groupBy(rows, (row) => row.categoryName);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[...groups].map(([category, items]) => (
        <section
          key={category}
          className="kr-solid rounded-xl p-4"
          aria-label={category}
        >
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="font-medium">{category}</h2>
            <span className="text-sm tabular-nums text-muted-foreground">
              {items.reduce((sum, i) => sum + i.quantity, 0)} en total
            </span>
          </div>
          <ul className="grid gap-1 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2">
                <span className={item.isPerson ? "" : "text-muted-foreground"}>
                  {item.placeName}
                </span>
                <span className="font-medium tabular-nums">
                  {item.quantity}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
