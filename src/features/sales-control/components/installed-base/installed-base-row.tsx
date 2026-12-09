// src/features/sales-control/components/installed-base/installed-base-row.tsx
// Fila de la base instalada: producto, seriales, tecnología, CV y vigencia; sin montos (regla 12). El serial
// enlaza a su trazabilidad solo para quien consulta inventario (§2.8).
import Link from "next/link";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatTypedDate } from "@/lib/parse-typed-date";
import type { InstalledBaseItem } from "../../queries/list-customer-installed-base";
import { CoverageBadge } from "./coverage-badge";

type Props = { item: InstalledBaseItem; canTraceSerials: boolean };

export function InstalledBaseRow({ item, canTraceSerials }: Props) {
  return (
    <TableRow>
      <TableCell className="max-w-80 whitespace-normal">
        <span className="font-medium">{item.description}</span>
        {item.code && (
          <span className="block text-xs text-muted-foreground">
            {item.code}
            {item.quantity && ` · ${Number(item.quantity)} u.`}
          </span>
        )}
      </TableCell>
      <TableCell className="max-w-56 whitespace-normal">
        {item.serials.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <ul className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-xs">
            {item.serials.map((serial) => (
              <li key={serial}>
                {canTraceSerials ? (
                  <Link
                    href={`/inventario/seriales?serial=${encodeURIComponent(serial)}`}
                    className="hover:underline"
                  >
                    {serial}
                  </Link>
                ) : (
                  serial
                )}
              </li>
            ))}
          </ul>
        )}
      </TableCell>
      <TableCell>{item.technology?.name ?? "—"}</TableCell>
      <TableCell>
        <Link href={`/cv/${item.cvId}`} className="font-medium hover:underline">
          {item.cvLabel}
        </Link>
      </TableCell>
      <TableCell className="text-xs tabular-nums text-muted-foreground">
        {item.coverageEnd
          ? item.coverageStart
            ? `${formatTypedDate(item.coverageStart)} – ${formatTypedDate(item.coverageEnd)}`
            : `Hasta ${formatTypedDate(item.coverageEnd)}`
          : "—"}
      </TableCell>
      <TableCell>
        <CoverageBadge {...item} />
      </TableCell>
    </TableRow>
  );
}
