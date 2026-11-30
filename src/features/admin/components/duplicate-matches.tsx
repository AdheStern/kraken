// src/features/admin/components/duplicate-matches.tsx
// «¿Es alguna de estas personas?»: las coincidencias del contacto nuevo, con qué usar de cada una o crear otra
// persona (decisión 2026-11-06). Si trabaja en otra empresa, «También atiende aquí» la comparte sin cerrar su puesto;
// quien gestiona contactos puede además transferirla (decisión 2026-11-16). Si existe fuera de las áreas de quien
// crea, solo se avisa que existe, sin nombre ni cliente (decisión 2026-11-30).
"use client";

import { Button } from "@/components/ui/button";
import {
  type CompanyRef,
  isSameCompany,
} from "@/domain/customers/contact-company";
import type {
  ContactMatch,
  MatchReason,
} from "@/domain/customers/contact-matching";

const REASONS: Record<MatchReason, string> = {
  CORREO: "mismo correo",
  TELEFONO: "mismo teléfono",
  NOMBRE: "nombre parecido",
};

type Props = {
  company: CompanyRef;
  matches: ContactMatch[];
  hiddenMatch: boolean;
  canTransfer: boolean;
  isPending: boolean;
  onPick: (match: ContactMatch, mode: "add" | "transfer") => void;
  onCreateAnyway: () => void;
};

export function DuplicateMatches({
  company,
  matches,
  hiddenMatch,
  canTransfer,
  isPending,
  onPick,
  onCreateAnyway,
}: Props) {
  return (
    <section
      aria-labelledby="duplicados"
      className="grid gap-2 rounded-lg border border-warning/50 bg-warning/5 p-3"
    >
      {matches.length > 0 && (
        <h3 id="duplicados" className="text-sm font-medium">
          ¿Es alguna de estas personas? Así su historial queda en una sola
          ficha.
        </h3>
      )}
      {hiddenMatch && (
        <p
          id={matches.length > 0 ? undefined : "duplicados"}
          className="text-sm"
        >
          Ya existe un contacto con ese correo o teléfono que no está asociado a
          tus áreas. Para no duplicarlo, pide a un gerente o a Administración
          que le agregue tu área.
        </p>
      )}
      <ul className="grid gap-2">
        {matches.map((m) => {
          const isHere =
            m.isActive && isSameCompany(m.company, company.kind, company.id);
          return (
            <li
              key={m.contactId}
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[
                    m.position,
                    m.company.name,
                    m.isActive ? "activo" : "ya no trabaja ahí",
                  ]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  · {m.reasons.map((r) => REASONS[r]).join(", ")}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={isPending || isHere}
                onClick={() => onPick(m, "add")}
              >
                {isHere
                  ? "Ya es contacto aquí"
                  : m.isActive
                    ? "También atiende aquí"
                    : "Es esta persona: agregar aquí"}
              </Button>
              {canTransfer && m.isActive && !isHere && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => onPick(m, "transfer")}
                >
                  Se cambió: transferir desde {m.company.name}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Button
        size="sm"
        variant="ghost"
        className="justify-self-start"
        disabled={isPending}
        onClick={onCreateAnyway}
      >
        {matches.length > 0
          ? "Es otra persona: crear un contacto nuevo"
          : "Crear el contacto de todas formas"}
      </Button>
    </section>
  );
}
