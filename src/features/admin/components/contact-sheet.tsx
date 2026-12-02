// src/features/admin/components/contact-sheet.tsx
// Alta o edición del puesto de un contacto: nombre, cargo, correos y teléfonos (listas, decisión 2026-12-01),
// municipio, sucursal, áreas de DIMA con las que trata y quiénes de DIMA lo atienden (decisión 2026-11-06).
"use client";

import { LoaderCircle } from "lucide-react";
import { type ReactElement, useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { CatalogMultiCombobox } from "@/components/forms/catalog-multi-combobox";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { CompanyRef } from "@/domain/customers/contact-company";
import { fromContactPointDrafts } from "../contact-point-drafts";
import type { ContactFormOptions, CustomerContactView } from "../types";
import { contactFormDefaults } from "./contact-form-defaults";
import { ContactPointsField } from "./contact-points-field";
import { DuplicateMatches } from "./duplicate-matches";
import { LabeledInput } from "./labeled-input";
import { SiblingPositionsField } from "./sibling-positions-field";
import { useContactSave } from "./use-contact-save";

type Props = {
  company: CompanyRef;
  contact?: CustomerContactView;
  options: ContactFormOptions;
  canManage: boolean;
  trigger: ReactElement;
};

const TEXT = [
  ["name", "Nombre"],
  ["position", "Cargo"],
] as const;

export function ContactSheet({
  company,
  contact,
  options,
  canManage,
  trigger,
}: Props) {
  const [open, setOpen] = useState(false);
  const defaults = contactFormDefaults(contact);
  const [text, setText] = useState(defaults.text);
  const [links, setLinks] = useState(defaults.links);
  const [emails, setEmails] = useState(defaults.emails);
  const [phones, setPhones] = useState(defaults.phones);

  const saving = useContactSave({
    company,
    contactId: contact?.id ?? null,
    canTransfer: canManage,
    onDone: () => setOpen(false),
  });
  const { isPending, error, matches, mustChoose, save } = saving;
  const form = {
    ...text,
    ...links,
    emails: fromContactPointDrafts(emails),
    phones: fromContactPointDrafts(phones),
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            {contact ? `Editar ${contact.name}` : "Nuevo contacto"}
          </SheetTitle>
        </SheetHeader>
        <form
          id="contact-form"
          className="grid gap-3 px-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save(form);
          }}
        >
          {TEXT.map(([key, label]) => (
            <LabeledInput
              key={key}
              label={label}
              required={key === "name"}
              value={text[key]}
              onChange={(value) => setText({ ...text, [key]: value })}
            />
          ))}
          {(["EMAIL", "PHONE"] as const).map((channel) => (
            <ContactPointsField
              key={channel}
              channel={channel}
              rows={channel === "EMAIL" ? emails : phones}
              onChange={channel === "EMAIL" ? setEmails : setPhones}
              className="sm:col-span-2"
            />
          ))}
          <FormField label="Municipio" htmlFor="contact-municipality">
            <CatalogCombobox
              id="contact-municipality"
              options={options.municipalities}
              value={links.municipalityId}
              onChange={(municipalityId) =>
                setLinks({ ...links, municipalityId })
              }
              placeholder="Santa Cruz de la Sierra, Yacuiba…"
            />
          </FormField>
          {company.kind === "CLIENTE" && (
            <FormField label="Sucursal" htmlFor="contact-branch">
              <CatalogCombobox
                id="contact-branch"
                options={options.branches}
                value={links.branchId}
                onChange={(branchId) => setLinks({ ...links, branchId })}
                placeholder={
                  options.branches.length ? "Oficina central" : "Sin sucursales"
                }
                disabled={options.branches.length === 0}
              />
            </FormField>
          )}
          <FormField
            label="Áreas de DIMA con las que trata"
            htmlFor="contact-areas"
            className="sm:col-span-2"
          >
            <CatalogMultiCombobox
              id="contact-areas"
              options={options.areas}
              value={links.areaIds}
              onChange={(areaIds) => setLinks({ ...links, areaIds })}
              placeholder="DIMASOFT, DIMANET…"
            />
          </FormField>
          <FormField
            label="Quiénes de DIMA lo atienden"
            htmlFor="contact-users"
            className="sm:col-span-2"
          >
            <CatalogMultiCombobox
              id="contact-users"
              options={options.users}
              value={links.userIds}
              onChange={(userIds) => setLinks({ ...links, userIds })}
              placeholder="Comercial, ingeniero…"
            />
          </FormField>
          <SiblingPositionsField
            legend="También es contacto de otras empresas"
            hint="Aplica el correo y el teléfono también en las marcadas. El nombre se actualiza en todas."
            siblings={contact?.otherActive ?? []}
            value={links.syncContactIds}
            onChange={(syncContactIds) =>
              setLinks({ ...links, syncContactIds })
            }
          />
        </form>
        {matches && mustChoose && (
          <div className="px-4">
            <DuplicateMatches
              company={company}
              matches={matches}
              hiddenMatch={saving.hiddenMatch}
              canTransfer={canManage}
              isPending={isPending}
              onPick={(match, mode) => saving.pickMatch(match, form, mode)}
              onCreateAnyway={() => saving.createAnyway(form)}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="px-4 text-sm text-destructive">
            {error}
          </p>
        )}
        <SheetFooter>
          <Button
            type="submit"
            form="contact-form"
            disabled={isPending || mustChoose}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {contact ? "Guardar cambios" : "Agregar contacto"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
