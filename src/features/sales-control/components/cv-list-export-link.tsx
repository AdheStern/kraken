// src/features/sales-control/components/cv-list-export-link.tsx
// Botón «Exportar Excel» del listado de CV: descarga las columnas de la tabla con todos los CV que cumplen los
// filtros, en su orden y sin paginar (AGENTS.md §5).
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function CvListExportLink({ query }: { query: string }) {
  const params = new URLSearchParams(query);
  for (const key of ["pagina", "filas"]) params.delete(key);
  const search = params.toString();
  return (
    <a
      href={`/api/cv/export.xlsx${search ? `?${search}` : ""}`}
      className={buttonVariants({ variant: "outline" })}
    >
      <Download aria-hidden="true" />
      Exportar Excel
    </a>
  );
}
