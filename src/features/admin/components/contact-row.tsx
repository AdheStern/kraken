// src/features/admin/components/contact-row.tsx
// Un puesto de contacto: sus datos, municipio y sucursal, áreas, quiénes lo atienden y, si ya no está, desde/hasta
// y el motivo; quien gestiona contactos lo edita, transfiere, da de baja o reactiva (decisión 2026-11-06); quien crea
// contactos lo comparte con otras empresas (decisión 2026-11-16).
"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CompanyRef } from "@/domain/customers/contact-company";
import { cn } from "@/lib/utils";
import { setCustomerContactActive } from "../actions/set-customer-contact-active";
import { contactPointsText } from "../contact-point-drafts";
import type { ContactFormOptions, CustomerContactView } from "../types";
import { ContactSheet } from "./contact-sheet";
import { ShareContactSheet } from "./share-contact-sheet";
import { TransferContactSheet } from "./transfer-contact-sheet";
import { useAdminAction } from "./use-admin-action";

type Props = {
  company: CompanyRef;
  contact: CustomerContactView;
  options: ContactFormOptions;
  canManage: boolean;
  canShare: boolean;
};

export function ContactRow({
  company,
  contact: c,
  options,
  canManage,
  canShare,
}: Props) {
  const { isPending, error, run } = useAdminAction();
  const details = [
    c.position,
    contactPointsText(c.emails),
    contactPointsText(c.phones),
    c.municipalityLabel,
    c.branchName,
  ]
    .filter(Boolean)
    .join(" · ");
  const period =
    c.startedOn || c.endedOn
      ? `${c.startedOn ?? "…"} → ${c.endedOn ?? "hoy"}${c.exitReason ? ` · ${c.exitReason}` : ""}`
      : null;
  return (
    <li className="grid gap-1 px-4 py-2.5">
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 text-sm",
          !c.isActive && "text-muted-foreground",
        )}
      >
        {/* POR QUÉ: con basis-64 las acciones bajan a su propia línea en un teléfono en vez de empujar la fila. */}
        <div className="min-w-0 flex-1 basis-64">
          <p className="truncate font-medium">
            <Link
              href={`/clientes/contactos/${c.personId}`}
              className="underline-offset-4 hover:underline"
              title="Ver su historial de empresas"
            >
              {c.name}
            </Link>
          </p>
          {details && (
            <p className="break-words text-muted-foreground sm:truncate">
              {details}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {c.areaCodes.map((code) => (
              <Badge key={code} variant="secondary">
                {code}
              </Badge>
            ))}
            {c.userNames.length > 0 && (
              <span>Lo atienden: {c.userNames.join(", ")}</span>
            )}
            {period && <span>{period}</span>}
            {c.otherActive.length > 0 && (
              <span>
                También de:{" "}
                {c.otherActive.map((s) => s.company.name).join(", ")}
              </span>
            )}
          </div>
        </div>
        {canShare && c.isActive && company.kind === "CLIENTE" && (
          <ShareContactSheet
            contact={c}
            customers={options.customers}
            currentCustomerId={company.id}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Compartir a ${c.name} con otras empresas`}
              >
                Compartir
              </Button>
            }
          />
        )}
        {canManage && c.isActive && (
          <TransferContactSheet
            contact={c}
            customers={options.customers}
            currentCustomerId={company.kind === "CLIENTE" ? company.id : null}
            trigger={
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Transferir a ${c.name}`}
              >
                Transferir
              </Button>
            }
          />
        )}
        {canManage && c.isActive && (
          <ContactSheet
            company={company}
            contact={c}
            options={options}
            canManage
            trigger={
              <Button variant="ghost" size="sm" aria-label={`Editar ${c.name}`}>
                Editar
              </Button>
            }
          />
        )}
        {canManage && (
          <Button
            variant="ghost"
            size="sm"
            disabled={isPending}
            aria-label={`${c.isActive ? "Dar de baja" : "Reactivar"} ${c.name}`}
            onClick={() =>
              run(() =>
                setCustomerContactActive({ id: c.id, isActive: !c.isActive }),
              )
            }
          >
            {c.isActive ? "Dar de baja" : "Reactivar"}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}
