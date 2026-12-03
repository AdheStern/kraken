// src/domain/assets/device-sync/match-devices.ts
// Enlaza los dispositivos de Intune y Entra con los activos (AGENTS.md §2.12): primero por el id ya guardado,
// luego Intune por serial y, solo para lo que no está en Intune, Entra por nombre del equipo. Lo que no enlaza
// queda «sin enlazar» con su motivo. Pura: recibe la hora actual (regla 8).
import type {
  DeviceLink,
  DeviceMatch,
  DirectoryDevice,
  LinkableAsset,
  UnlinkedDeviceResult,
} from "./device-sync-types";

// POR QUÉ: dos objetos de Entra con el mismo nombre suelen ser una reinstalación; si ambos se usaron hace poco
// no se puede saber cuál es el equipo y se deja a TI.
const RECENT_DAYS = 30;
// Un objeto de Entra sin uso en 90 días es un resto (equipo dado de baja o reinstalado): no ensucia la lista.
const STALE_DAYS = 90;
// Seriales de relleno que algunos fabricantes dejan en el BIOS: no identifican a nadie.
const FILLER_SERIALS = new Set([
  "",
  "0",
  "DEFAULTSTRING",
  "TOBEFILLEDBYOEM",
  "SYSTEMSERIALNUMBER",
  "NONE",
]);

export function matchDevices(
  assets: readonly LinkableAsset[],
  intune: readonly DirectoryDevice[],
  entra: readonly DirectoryDevice[],
  now: Date,
): DeviceMatch {
  const state = new MatchState(assets);
  const freeIntune = state.linkById(intune, "intuneDeviceId");
  const covered = new Set(
    intune.map((d) => d.entraDeviceId).filter((id): id is string => !!id),
  );
  for (const device of freeIntune) state.linkBySerial(device);
  const joined = entra.filter(
    (d) => !covered.has(d.id) && d.joinType !== "REGISTRADO",
  );
  const freeEntra = state.linkById(joined, "entraDeviceId");
  state.linkByName(freeEntra, now);
  return { links: state.links, unlinked: state.unlinked };
}

class MatchState {
  readonly links: DeviceLink[] = [];
  readonly unlinked: UnlinkedDeviceResult[] = [];
  private readonly taken = new Set<string>();

  constructor(private readonly assets: readonly LinkableAsset[]) {}

  linkById(
    devices: readonly DirectoryDevice[],
    key: "intuneDeviceId" | "entraDeviceId",
  ): DirectoryDevice[] {
    const free: DirectoryDevice[] = [];
    for (const device of devices) {
      const asset = this.assets.find(
        (a) => a[key] === device.id && !this.taken.has(a.id),
      );
      if (asset) this.link(asset, device, false);
      else free.push(device);
    }
    return free;
  }

  linkBySerial(device: DirectoryDevice) {
    const serial = normalizeSerial(device.serial);
    const found = serial
      ? this.free().filter(
          (a) => !a.intuneDeviceId && normalizeSerial(a.serial) === serial,
        )
      : [];
    this.resolve(device, found);
  }

  linkByName(devices: readonly DirectoryDevice[], now: Date) {
    const fresh = devices.filter((d) => ageDays(d, now) <= STALE_DAYS);
    for (const group of groupByName(fresh)) {
      const recent = group.filter((d) => ageDays(d, now) <= RECENT_DAYS);
      if (recent.length > 1) {
        for (const device of recent) this.miss(device, "VARIAS_COINCIDENCIAS");
        continue;
      }
      const [newest] = [...group].sort(
        (a, b) => ageDays(a, now) - ageDays(b, now),
      );
      const name = normalizeName(newest.name);
      const found = name
        ? this.free().filter(
            (a) => !a.entraDeviceId && normalizeName(a.hostname) === name,
          )
        : [];
      this.resolve(newest, found);
    }
  }

  private resolve(device: DirectoryDevice, found: LinkableAsset[]) {
    if (found.length === 1) this.link(found[0], device, true);
    else
      this.miss(
        device,
        found.length === 0 ? "SIN_COINCIDENCIA" : "VARIAS_COINCIDENCIAS",
      );
  }

  private free() {
    return this.assets.filter((a) => !this.taken.has(a.id));
  }

  private link(asset: LinkableAsset, device: DirectoryDevice, isNew: boolean) {
    this.taken.add(asset.id);
    this.links.push({ assetId: asset.id, device, isNew });
  }

  private miss(
    device: DirectoryDevice,
    reason: UnlinkedDeviceResult["reason"],
  ) {
    this.unlinked.push({ device, reason });
  }
}

export function normalizeSerial(value: string | null): string | null {
  const clean = (value ?? "").replace(/[\s.\-_]/g, "").toUpperCase();
  return FILLER_SERIALS.has(clean) ? null : clean;
}

function normalizeName(value: string | null): string | null {
  const clean = (value ?? "").trim().toUpperCase();
  return clean || null;
}

function groupByName(devices: readonly DirectoryDevice[]): DirectoryDevice[][] {
  const groups = new Map<string, DirectoryDevice[]>();
  for (const device of devices) {
    const key = normalizeName(device.name) ?? `#${device.id}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  return [...groups.values()];
}

function ageDays(device: DirectoryDevice, now: Date): number {
  if (!device.lastSeenAt) return Number.POSITIVE_INFINITY;
  return (now.getTime() - Date.parse(device.lastSeenAt)) / 86_400_000;
}
