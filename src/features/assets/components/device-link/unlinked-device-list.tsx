// src/features/assets/components/device-link/unlinked-device-list.tsx
// Dispositivos de Intune y Entra que la sincronización no pudo enlazar, con su motivo y «Enlazar» para TI
// (AGENTS.md §2.12).
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import type {
  LinkableAssetOption,
  UnlinkedDeviceRow,
} from "../../unlinked-device-types";
import { LinkDeviceDialog } from "./link-device-dialog";
import { UNLINKED_REASON_LABELS as REASONS } from "./unlinked-reason-labels";

const WHEN = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeZone: "America/La_Paz",
});

type Props = {
  devices: UnlinkedDeviceRow[];
  assets: LinkableAssetOption[];
  isFiltered: boolean;
};

export function UnlinkedDeviceList({ devices, assets, isFiltered }: Props) {
  if (devices.length === 0 && isFiltered)
    return (
      <KrakenEmpty mood="curious" title="Ningún dispositivo coincide.">
        Prueba con otro nombre, serial o usuario, o quita un filtro.
      </KrakenEmpty>
    );
  if (devices.length === 0)
    return (
      <KrakenEmpty title="Todo enlazado.">
        La próxima sincronización es a las 03:00.
      </KrakenEmpty>
    );
  return (
    <ul className="kr-solid divide-y divide-border/60 rounded-xl">
      {devices.map((d) => (
        <li
          key={d.id}
          className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[1fr_auto] md:items-center"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-medium">
                {d.deviceName ?? "Sin nombre"}
              </span>
              <Badge variant="outline">
                {d.source === "INTUNE" ? "Intune" : "Entra"}
              </Badge>
              <Badge variant="secondary">{REASONS[d.reason]}</Badge>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {[
                d.serial && `S/N ${d.serial}`,
                d.operatingSystem,
                d.primaryUser && `Usuario: ${d.primaryUser}`,
                d.lastSeenAt &&
                  `Última conexión: ${WHEN.format(new Date(d.lastSeenAt))}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <LinkDeviceDialog
            device={d}
            assets={assets.filter((a) =>
              d.source === "INTUNE" ? !a.hasIntune : !a.hasEntra,
            )}
          />
        </li>
      ))}
    </ul>
  );
}
