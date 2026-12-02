// src/features/admin/components/customer-form.tsx
// Ficha de un cliente (razón social, sigla, NIT, rubro, tipo, correos y teléfonos, municipio, IDs por fabricante y notas): alta o edición; de solo
// lectura para quien no gestiona clientes (decisión 2026-11-06).
"use client";

import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useMarkCreated } from "@/components/forms/fresh-after-create";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertCustomer } from "../actions/upsert-customer";
import {
  fromContactPointDrafts,
  toContactPointDrafts,
} from "../contact-point-drafts";
import type { CustomerDetail, CustomerFormOptions } from "../types";
import { ContactPointsField } from "./contact-points-field";
import {
  type Classification,
  CustomerClassificationFields,
} from "./customer-classification-fields";
import {
  CustomerVendorIdsField,
  newVendorIdDraft,
} from "./customer-vendor-ids-field";
import { LabeledInput } from "./labeled-input";
import { useAdminAction } from "./use-admin-action";

type Draft = Record<
  "name" | "acronym" | "taxId" | "address" | "country",
  string
>;

const FIELDS: {
  key: keyof Draft;
  label: string;
  wide?: boolean;
  type?: string;
}[] = [
  { key: "name", label: "Razón social", wide: true },
  { key: "acronym", label: "Sigla" },
  { key: "taxId", label: "NIT" },
  { key: "address", label: "Dirección" },
  { key: "country", label: "País" },
];

export function CustomerForm({
  customer,
  options,
  readOnly = false,
}: {
  customer?: CustomerDetail;
  options: CustomerFormOptions;
  readOnly?: boolean;
}) {
  const { isPending, error, run } = useAdminAction();
  const markCreated = useMarkCreated();
  const [saved, setSaved] = useState(false);
  const notesId = useId();
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [draft, setDraft] = useState<Draft>({
    name: customer?.name ?? "",
    acronym: customer?.acronym ?? "",
    taxId: customer?.taxId ?? "",
    address: customer?.address ?? "",
    country: customer?.country ?? "Bolivia",
  });
  const [emails, setEmails] = useState(() =>
    toContactPointDrafts(customer?.emails ?? []),
  );
  const [phones, setPhones] = useState(() =>
    toContactPointDrafts(customer?.phones ?? []),
  );
  const [vendorIds, setVendorIds] = useState(() =>
    (customer?.vendorIds ?? []).map((v) =>
      newVendorIdDraft({ ...v, label: v.label ?? "" }),
    ),
  );
  const [classification, setClassification] = useState<Classification>({
    industryId: customer?.industryId ?? null,
    companyType: customer?.companyType ?? null,
    municipalityId: customer?.municipalityId ?? null,
    groupId: customer?.groupId ?? null,
  });

  async function save() {
    setSaved(false);
    const input = {
      id: customer?.id ?? null,
      ...draft,
      notes,
      emails: fromContactPointDrafts(emails),
      phones: fromContactPointDrafts(phones),
      vendorIds: vendorIds.map(({ key: _key, ...v }) => v),
      ...classification,
    };
    if (!customer)
      return run(
        () => upsertCustomer(input),
        (data) => {
          markCreated();
          return `/clientes/${data.id}`;
        },
      );
    setSaved(await run(() => upsertCustomer(input)));
  }

  return (
    <form
      className="kr-surface grid gap-4 rounded-xl p-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <fieldset disabled={readOnly} className="contents">
        {FIELDS.map((f) => (
          <LabeledInput
            key={f.key}
            label={f.label}
            required={!readOnly && f.key === "name"}
            type={f.type}
            value={draft[f.key]}
            onChange={(value) => setDraft({ ...draft, [f.key]: value })}
            className={f.wide ? "sm:col-span-2" : undefined}
          />
        ))}
        <ContactPointsField
          channel="EMAIL"
          rows={emails}
          onChange={setEmails}
          readOnly={readOnly}
          className="sm:col-span-2"
        />
        <ContactPointsField
          channel="PHONE"
          rows={phones}
          onChange={setPhones}
          readOnly={readOnly}
          className="sm:col-span-2"
        />
        <CustomerClassificationFields
          value={classification}
          onChange={(patch) =>
            setClassification({ ...classification, ...patch })
          }
          options={options}
          legacyCity={customer?.city ?? null}
          readOnly={readOnly}
        />
        <CustomerVendorIdsField
          rows={vendorIds}
          onChange={setVendorIds}
          technologies={options.technologies}
          readOnly={readOnly}
        />
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor={notesId}>Notas</Label>
          <Textarea
            id={notesId}
            value={notes}
            maxLength={4000}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </fieldset>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={isPending}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {customer ? "Guardar cambios" : "Crear cliente"}
          </Button>
          {saved && !error && (
            <output className="block text-sm text-muted-foreground">
              Guardado. Un CV en borrador toma estos datos al guardar su
              cabecera; los enviados o aprobados conservan su copia.
            </output>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
