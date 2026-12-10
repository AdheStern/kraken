// src/components/activity-heatmap/activity-month-row.tsx
// Fila de meses sobre el calendario de actividad: una pista por columna de semana, con el nombre del mes en la
// columna de su día 1. Usa la misma grilla de columnas que los días para quedar alineada.

export function ActivityMonthRow({ marks }: { marks: (string | null)[] }) {
  return (
    <div
      aria-hidden="true"
      className="grid h-4 auto-cols-[0.75rem] grid-flow-col gap-[3px] text-[10px] leading-none text-muted-foreground"
    >
      {marks.map((mark, column) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: la columna es la identidad de la pista.
          key={column}
          className="relative"
        >
          {mark && (
            <span className="absolute top-0 left-0 whitespace-nowrap">
              {mark}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
