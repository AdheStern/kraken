// src/features/auth/components/backup-codes-view.tsx
// Códigos de respaldo recién generados: se muestran una sola vez, con copiar, antes de seguir (AGENTS.md ADR-05).
"use client";

import { Button } from "@/components/ui/button";

type Props = { codes: string[]; continueHref: string };

export function BackupCodesView({ codes, continueHref }: Props) {
  return (
    <section className="grid gap-3">
      <p className="text-sm">
        Guarda estos códigos de respaldo en un lugar seguro. Cada uno sirve una
        sola vez si no tienes ninguno de tus dispositivos a mano; no se vuelven
        a mostrar.
      </p>
      <ul className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigator.clipboard.writeText(codes.join("\n"))}
        >
          Copiar códigos
        </Button>
        <Button
          type="button"
          onClick={() => window.location.assign(continueHref)}
        >
          Ya los guardé, continuar
        </Button>
      </div>
    </section>
  );
}
