// src/features/admin/components/transfer-contact-sheet.tsx
// «Transferir a otra empresa»: la persona deja este cliente (hoy, con el motivo) y empieza en otro con su nuevo
// cargo, correos y teléfonos (listas, decisión 2026-12-01); sus áreas, responsables y municipio pasan igual (decisión 2026-11-06). Si era contacto de
// otras empresas, deja también las marcadas, todas por defecto (decisión 2026-11-16).
"use client";

import { LoaderCircle } from "lucide-react";
import { type ReactElement, useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { isSameCompany } from "@/domain/customers/contact-company";
import { transferCustomerContact } from "../actions/transfer-customer-contact";
import {
  fromContactPointDrafts,
  toContactPointDrafts,
} from "../contact-point-drafts";
import type { ContactFormOptions, CustomerContactView } from "../types";
import { ContactPointsField } from "./contact-points-field";
import { LabeledInput } from "./labeled-input";
import { SiblingPositionsField } from "./sibling-positions-field";
import { useAdminAction } from "./use-admin-action";

type Props = {
  contact: CustomerContactView;
  customers: ContactFormOptions["customers"];
  // null si el contacto es de un proveedor: se ofrecen todos los clientes.
  currentCustomerId: string | null;
  trigger: ReactElement;
};

export function TransferContactSheet({
  contact,
  customers,
  currentCustomerId,
  trigger,
}: Props) {
  const { isPending, error, run } = useAdminAction();
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [alsoCloseIds, setAlsoCloseIds] = useState(() =>
    contact.otherActive.map((s) => s.contactId),
  );
  const [draft, setDraft] = useState({
    position: contact.position ?? "",
    reason: "",
  });
  const [emails, setEmails] = useState(() =>
    toContactPointDrafts(contact.emails),
  );
  const [phones, setPhones] = useState(() =>
    toContactPointDrafts(contact.phones),
  );

  async function transfer() {
    if (!customerId) return;
    const ok = await run(() =>
      transferCustomerContact({
        fromContactId: contact.id,
        alsoCloseIds,
        customerId,
        name: contact.name,
        municipalityId: contact.municipalityId,
        areaIds: contact.areaIds,
        userIds: contact.userIds,
        emails: fromContactPointDrafts(emails),
        phones: fromContactPointDrafts(phones),
        ...draft,
      }),
    );
    if (ok) setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Transferir a {contact.name}</SheetTitle>
          <SheetDescription>
            Su puesto aquí queda cerrado con fecha de hoy y su historial se
            conserva en su ficha.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-3 px-4 sm:grid-cols-2">
          <FormField
            label="Nueva empresa"
            required
            htmlFor="transfer-customer"
            className="sm:col-span-2"
          >
            <CatalogCombobox
              id="transfer-customer"
              options={customers.filter(
                (c) =>
                  c.id !== currentCustomerId &&
                  !contact.otherActive.some((s) =>
                    isSameCompany(s.company, "CLIENTE", c.id),
                  ),
              )}
              value={customerId}
              onChange={setCustomerId}
              placeholder="Nombre o NIT"
            />
          </FormField>
          <LabeledInput
            label="Nuevo cargo"
            value={draft.position}
            onChange={(position) => setDraft({ ...draft, position })}
          />
          <ContactPointsField
            channel="EMAIL"
            rows={emails}
            onChange={setEmails}
            className="sm:col-span-2"
          />
          <ContactPointsField
            channel="PHONE"
            rows={phones}
            onChange={setPhones}
            className="sm:col-span-2"
          />
          <LabeledInput
            label="Motivo (opcional: «Pasó a …»)"
            value={draft.reason}
            onChange={(reason) => setDraft({ ...draft, reason })}
            className="sm:col-span-2"
          />
          <SiblingPositionsField
            legend="También deja"
            hint="Era contacto de estas empresas: se cierran con la misma fecha y motivo. Desmarca las que sigue atendiendo."
            siblings={contact.otherActive}
            value={alsoCloseIds}
            onChange={setAlsoCloseIds}
          />
        </div>
        {error && (
          <p role="alert" className="px-4 text-sm text-destructive">
            {error}
          </p>
        )}
        <SheetFooter>
          <Button onClick={transfer} disabled={isPending || !customerId}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Transferir
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
