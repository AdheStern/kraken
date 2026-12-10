// src/features/dashboards/components/engineer-view-tabs.tsx
// Pestañas del tablero de ingenieros: el desempeño del periodo o la carga de la semana (?vista=carga), con la barra
// animada de los demás módulos (AGENTS.md §6, decisión 2026-12-10).
import { GooeyNav } from "@/components/ui/gooey-nav";

export function EngineerViewTabs({
  active,
  query,
}: {
  active: "desempeno" | "carga";
  query: string;
}) {
  return (
    <GooeyNav
      label="Desempeño o carga de la semana"
      active={active}
      items={[
        {
          key: "desempeno",
          label: "Desempeño",
          href: `/tableros/ingenieros${query ? `?${query}` : ""}`,
        },
        {
          key: "carga",
          label: "Carga de la semana",
          href: `/tableros/ingenieros?vista=carga${query ? `&${query}` : ""}`,
        },
      ]}
    />
  );
}
