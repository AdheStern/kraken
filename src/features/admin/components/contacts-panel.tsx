// src/features/admin/components/contacts-panel.tsx
// Contactos de un cliente o de un proveedor (decisión 2026-11-30): los puestos activos y, aparte, los anteriores (quien se fue o se dio de baja), con el
// alta en un diálogo. Exportar, editar, transferir y dar de baja, solo quien gestiona contactos (decisión 2026-11-06);
// compartir, quien crea contactos (decisión 2026-11-16).
"use client";

import { FileDown, Plus } from "lucide-react";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CompanyRef } from "@/domain/customers/contact-company";
import type { ContactFormOptions, CustomerContactView } from "../types";
import { ContactRow } from "./contact-row";
import { ContactSheet } from "./contact-sheet";

type Props = {
  company: CompanyRef;
  contacts: CustomerContactView[];
  options: ContactFormOptions;
  canManage: boolean;
  canShare: boolean;
};

export function ContactsPanel(props: Props) {
  const { company, contacts, options, canManage } = props;
  const isCustomer = company.kind === "CLIENTE";
  const active = contacts.filter((c) => c.isActive);
  const former = contacts.filter((c) => !c.isActive);
  return (
    // TRAMPA: sin grid-cols-1 (minmax(0,1fr)) la columna toma el ancho completo de los textos truncados y la tarjeta
    // se sale de la pantalla.
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap justify-end gap-2">
        {canManage && (
          <a
            href={`/api/customers/contacts.xlsx?${isCustomer ? "cliente" : "proveedor"}=${company.id}&todos=1`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <FileDown aria-hidden="true" />
            Exportar a Excel
          </a>
        )}
        <ContactSheet
          company={company}
          options={options}
          canManage={canManage}
          trigger={
            <Button size="sm">
              <Plus aria-hidden="true" />
              Nuevo contacto
            </Button>
          }
        />
      </div>
      {active.length === 0 ? (
        <KrakenEmpty
          compact
          title={`Este ${isCustomer ? "cliente" : "proveedor"} no tiene contactos activos.`}
        >
          {isCustomer
            ? "Agrega a la persona con quien se coordina la compra: su nombre, cargo, correo y teléfono quedan a mano para armar el CV."
            : "Agrega a tu ejecutivo de cuenta o a su soporte: su cargo, correo y teléfono quedan a mano en la libreta."}
        </KrakenEmpty>
      ) : (
        <List {...props} contacts={active} />
      )}
      {former.length > 0 && (
        <section
          className="grid grid-cols-1 gap-2"
          aria-labelledby="contactos-anteriores"
        >
          <h3
            id="contactos-anteriores"
            className="text-xs font-medium text-muted-foreground uppercase"
          >
            Anteriores · {former.length}
          </h3>
          <List {...props} contacts={former} />
        </section>
      )}
    </div>
  );
}

function List({ company, contacts, options, canManage, canShare }: Props) {
  return (
    <ul className="kr-surface divide-y divide-border/60 rounded-xl">
      {contacts.map((c) => (
        <ContactRow
          key={c.id}
          company={company}
          contact={c}
          options={options}
          canManage={canManage}
          canShare={canShare}
        />
      ))}
    </ul>
  );
}
