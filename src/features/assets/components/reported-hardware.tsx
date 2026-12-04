// src/features/assets/components/reported-hardware.tsx
// Lo que Intune reporta del equipo (fabricante, modelo, RAM y almacenamiento) frente a sus piezas registradas
// (AGENTS.md §2.12). Una diferencia va en ámbar y con texto: suele ser un cambio de piezas que no se registró.
import type { HardwareCheck } from "@/domain/assets/compare-reported-hardware";
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { ItSyncView } from "../types";

type Hardware = NonNullable<ItSyncView["hardware"]>;

const DOTS: Record<HardwareCheck["status"], string> = {
  COINCIDE: "bg-success",
  NO_COINCIDE: "bg-warning",
  SIN_PIEZAS: "bg-muted-foreground/40",
};

export function ReportedHardware({ hardware }: { hardware: Hardware }) {
  const { memory, storage } = hardware.comparison;
  const device = toDeviceName(hardware.manufacturer, hardware.model);
  if (!device && !memory && !storage) return null;
  return (
    <div className="mt-4 border-t pt-3">
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">
        Según Intune
      </h3>
      <dl className="grid gap-2.5 text-sm">
        {device && <Row label="Equipo" value={device} />}
        {memory && <CheckRow label="RAM" check={memory} />}
        {storage && <CheckRow label="Almacenamiento" check={storage} />}
      </dl>
    </div>
  );
}

// POR QUÉ: Intune suele repetir el fabricante en el modelo («HP» + «HP EliteBook 840 G8»).
function toDeviceName(manufacturer: string | null, model: string | null) {
  if (model && manufacturer && model.startsWith(manufacturer)) return model;
  return [manufacturer, model].filter(Boolean).join(" ");
}

function CheckRow({ label, check }: { label: string; check: HardwareCheck }) {
  const detail =
    check.status === "COINCIDE"
      ? "coincide"
      : check.status === "SIN_PIEZAS"
        ? "sin piezas"
        : `piezas: ${toSizeLabel(check.registeredGb)}`;
  return (
    <Row
      label={label}
      value={`${toSizeLabel(check.reportedGb)} · ${detail}`}
      dot={DOTS[check.status]}
    />
  );
}

function Row({
  label,
  value,
  dot,
}: {
  label: string;
  value: string;
  dot?: string;
}) {
  return (
    <div className="grid grid-cols-[9rem_1fr] items-center gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2">
        {dot && (
          <span
            className={`size-2.5 shrink-0 rounded-full ${dot}`}
            aria-hidden="true"
          />
        )}
        <span className="[overflow-wrap:anywhere]">{value}</span>
      </dd>
    </div>
  );
}
