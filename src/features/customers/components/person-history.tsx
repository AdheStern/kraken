// src/features/customers/components/person-history.tsx
// Historial de una persona de contacto: sus puestos en cada empresa, del actual al más antiguo, con desde/hasta y
// el motivo de salida (decisión 2026-11-06).

import Link from "next/link";
import { companyHref } from "@/features/admin/contact-company-href";
import { contactPointsText } from "@/features/admin/contact-point-drafts";
import type { ContactPersonView } from "../types";

export function PersonHistory({
  person,
  canManage,
}: {
  person: ContactPersonView;
  canManage: boolean;
}) {
  return (
    <ol className="grid gap-3 border-l pl-4">
      {person.positions.map((p) => (
        <li key={p.id} className="relative text-sm">
          <span
            aria-hidden="true"
            className={`absolute top-1.5 -left-[1.3rem] size-2 rounded-full ${p.isActive ? "bg-primary" : "bg-muted-foreground"}`}
          />
          <p className="font-medium">
            {p.position ?? "Sin cargo"} ·{" "}
            {canManage ? (
              <Link
                href={companyHref(p.company)}
                className="underline-offset-4 hover:underline"
              >
                {p.company.name}
              </Link>
            ) : (
              p.company.name
            )}
          </p>
          <p className="text-muted-foreground">
            {[
              contactPointsText(p.emails),
              contactPointsText(p.phones),
              p.municipalityLabel,
              p.branchName,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-xs text-muted-foreground">
            {p.startedOn ?? "…"} → {p.isActive ? "hoy" : (p.endedOn ?? "…")}
            {p.exitReason && ` · ${p.exitReason}`}
            {p.areaCodes.length > 0 && ` · ${p.areaCodes.join(" / ")}`}
            {p.userNames.length > 0 &&
              ` · lo atienden ${p.userNames.join(", ")}`}
          </p>
        </li>
      ))}
    </ol>
  );
}
