// src/features/assets/components/it-profile-card.tsx
// Ficha de TI de un equipo con semáforo: fuera de dominio en rojo, sin cifrar en ámbar, sin dato en gris
// (AGENTS.md §2.12). El estado va siempre con texto además del color (DESIGN.md).
import type { ReactNode } from "react";
import type { ItProfileView } from "../types";

type Tone = "ok" | "warn" | "bad" | "none";

const TONES: Record<Tone, string> = {
  ok: "bg-success",
  warn: "bg-warning",
  bad: "bg-destructive",
  none: "bg-muted-foreground/40",
};

export function ItProfileCard({
  profile,
  action,
}: {
  profile: ItProfileView;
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
    ["Antivirus", profile.antivirus ?? "—"],
  ];
  return (
    <section className="kr-surface rounded-xl p-4" aria-labelledby="ficha-ti">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="ficha-ti" className="text-sm font-medium">
          Ficha de TI
        </h2>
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
              <span className="truncate">{value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function flag(value: boolean | null, badTone: Tone, yes: string, no: string) {
  if (value === null) return { text: "Sin dato", tone: "none" as Tone };
  return value
    ? { text: yes, tone: "ok" as Tone }
    : { text: no, tone: badTone };
}
