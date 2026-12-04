// src/features/assets/components/it-profile-card.tsx
// Ficha de TI de un equipo con semáforo: fuera de dominio en rojo, sin cifrar en ámbar, sin dato en gris
// (AGENTS.md §2.12). Dice su fuente (Intune, Entra o manual) y cuándo se leyó. El estado va siempre con texto
// además del color (DESIGN.md).
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { ItProfileView, ItSyncView } from "../types";
import { ReportedHardware } from "./reported-hardware";

type Tone = "ok" | "warn" | "bad" | "none";

const SOURCES: Record<ItSyncView["source"], string> = {
  INTUNE: "de Intune",
  ENTRA: "de Entra",
  MANUAL: "Manual",
};

const TONES: Record<Tone, string> = {
  ok: "bg-success",
  warn: "bg-warning",
  bad: "bg-destructive",
  none: "bg-muted-foreground/40",
};

export function ItProfileCard({
  profile,
  sync,
  action,
}: {
  profile: ItProfileView;
  sync: ItSyncView | null;
  // Editar la ficha, solo para TI.
  action?: ReactNode;
}) {
  const domain = flag(
    profile.isDomainJoined,
    "bad",
    profile.domain ? `Sí · ${profile.domain}` : "Sí",
    "Fuera de dominio",
  );
  const disk = flag(profile.isDiskEncrypted, "warn", "Cifrado", "Sin cifrar");
  const rows: [string, string, Tone?][] = [
    ["Nombre del equipo", profile.hostname ?? "—"],
    [
      "Sistema operativo",
      [profile.operatingSystem, profile.osVersion].filter(Boolean).join(" ") ||
        "—",
    ],
    ["Dominio", domain.text, domain.tone],
    ["Disco", disk.text, disk.tone],
    antivirusRow(profile.antivirus, sync?.defender ?? null),
  ];
  if (sync && sync.source !== "MANUAL") {
    // POR QUÉ: el cumplimiento solo lo conoce Intune; con Entra la fila diría siempre «Sin dato».
    if (sync.source === "INTUNE") {
      const compliant = flag(sync.isCompliant, "bad", "Sí", "No cumple");
      rows.push(["Cumple políticas", compliant.text, compliant.tone]);
    }
    if (sync.lastSeenAgo) rows.push(["Última conexión", sync.lastSeenAgo]);
  }
  return (
    <section className="kr-surface rounded-xl p-4" aria-labelledby="ficha-ti">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="ficha-ti" className="text-sm font-medium">
            Ficha de TI
          </h2>
          {sync && <Badge variant="outline">{SOURCES[sync.source]}</Badge>}
          {sync?.readAgo && sync.source !== "MANUAL" && (
            <span className="text-xs text-muted-foreground">
              leída {sync.readAgo}
            </span>
          )}
        </div>
        {action}
      </div>
      <dl className="grid gap-2.5 text-sm">
        {rows.map(([label, value, tone]) => (
          <div
            key={label}
            className="grid grid-cols-[9rem_1fr] items-center gap-2"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              {tone && (
                <span
                  className={`size-2.5 shrink-0 rounded-full ${TONES[tone]}`}
                  aria-hidden="true"
                />
              )}
              <span className="[overflow-wrap:anywhere]">{value}</span>
            </dd>
          </div>
        ))}
      </dl>
      {sync?.hardware && <ReportedHardware hardware={sync.hardware} />}
    </section>
  );
}

// POR QUÉ: con estado de Defender, la fila dice si está activo y al día y cuándo fue el último análisis.
function antivirusRow(
  name: string | null,
  defender: ItSyncView["defender"],
): [string, string, Tone?] {
  if (!defender) return ["Antivirus", name ?? "—"];
  const scan = defender.lastScanAgo
    ? ` · último análisis ${defender.lastScanAgo}`
    : "";
  return ["Antivirus", `Defender · ${defender.label}${scan}`, defender.tone];
}

function flag(value: boolean | null, badTone: Tone, yes: string, no: string) {
  if (value === null) return { text: "Sin dato", tone: "none" as Tone };
  return value
    ? { text: yes, tone: "ok" as Tone }
    : { text: no, tone: badTone };
}
