// src/features/sales-control/components/header/header-customer.tsx
// Sección Cliente de la cabecera del CV: cliente con su NIT; el contacto se elige entre los registrados del cliente y
// prellena nombre, correo, teléfono y dirección (la de su sucursal o la general), que quedan editables (AGENTS.md
// §2.1, decisión 2026-11-11). El cliente final va en «Soporte y licencias» (header-end-customer.tsx).
"use client";

import {
  Controller,
  type UseFormReturn,
  useFormState,
  useWatch,
} from "react-hook-form";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { FormField } from "@/components/forms/form-field";
import { PhoneField } from "@/components/forms/phone-field";
import { ValueChoices } from "@/components/forms/value-choices";
import { Input } from "@/components/ui/input";
import type { CvHeaderInput } from "../../schemas/cv-header-schema";
import type { CvContactOption, CvNewContact } from "../../types";
import { toContactValues } from "./contact-values";
import { HeaderSection } from "./header-section";
import { NewContactButton } from "./new-contact-button";

export type HeaderCustomerInfo = {
  name: string;
  taxId: string;
  // Dirección general del catálogo: la del CV cuando el contacto no tiene sucursal.
  address: string;
};

type Props = {
  form: UseFormReturn<CvHeaderInput>;
  contacts: CvContactOption[];
  newContact: CvNewContact | null;
  disabled: boolean;
  customer: HeaderCustomerInfo;
};

export function HeaderCustomer({
  form,
  contacts,
  newContact,
  disabled,
  customer,
}: Props) {
  const { errors } = useFormState({ control: form.control });
  const { control, register, setValue } = form;
  const contactName = useWatch({ control, name: "contactName" });
  const email = useWatch({ control, name: "contactEmail" }) ?? "";
  const phone = useWatch({ control, name: "contactPhone" }) ?? "";
  const pick = (field: "contactEmail" | "contactPhone") => (value: string) =>
    setValue(field, value, { shouldDirty: true });
  // POR QUÉ: la versión guarda la copia del contacto, no su id; el elegido se reconoce por el nombre.
  const chosen = contacts.find((c) => c.name === contactName.trim()) ?? null;

  function fill(contact: CvContactOption | undefined) {
    const values = toContactValues(contact, customer.address);
    const dirty = { shouldDirty: true };
    setValue("contactName", values.name, dirty);
    setValue("contactEmail", values.email, dirty);
    setValue("contactPhone", values.phone, dirty);
    setValue("contactAddress", values.address, dirty);
  }

  return (
    <HeaderSection title="Cliente">
      <FormField
        label="Cliente"
        htmlFor="cv-customer"
        hint="Se fija al crear el CV."
        // POR QUÉ: la razón social suele ser larga; en una columna se cortaba.
        className="sm:col-span-2 lg:col-span-3"
      >
        <Input id="cv-customer" value={customer.name} readOnly disabled />
      </FormField>
      <FormField label="NIT" htmlFor="cv-customer-tax-id">
        <Input
          id="cv-customer-tax-id"
          value={customer.taxId || "Sin NIT"}
          readOnly
          disabled
        />
      </FormField>
      <FormField
        label="Contacto registrado"
        htmlFor="cv-contact"
        hint={
          contacts.length === 0
            ? newContact
              ? "El cliente no tiene contactos: créalo con «+» o escríbelo al lado."
              : "El cliente no tiene contactos: escríbelo al lado."
            : "Elegirlo llena nombre, correo, teléfono y dirección; puedes corregirlos."
        }
      >
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <CatalogCombobox
              id="cv-contact"
              options={contacts}
              value={chosen?.id ?? null}
              onChange={(id) => fill(contacts.find((c) => c.id === id))}
              disabled={disabled || contacts.length === 0}
              placeholder="Buscar contacto"
            />
          </div>
          {newContact && !disabled && (
            <NewContactButton newContact={newContact} onCreated={fill} />
          )}
        </div>
      </FormField>
      <FormField
        label="Nombre del contacto"
        htmlFor="cv-contact-name"
        error={errors.contactName?.message}
      >
        <Input
          id="cv-contact-name"
          disabled={disabled}
          {...register("contactName")}
        />
      </FormField>
      <FormField
        label="Correo del contacto"
        htmlFor="cv-contact-email"
        error={errors.contactEmail?.message}
      >
        <Input
          id="cv-contact-email"
          type="email"
          disabled={disabled}
          {...register("contactEmail")}
        />
        <ValueChoices
          values={chosen?.emails ?? []}
          current={email}
          onPick={pick("contactEmail")}
          disabled={disabled}
        />
      </FormField>
      <Controller
        control={control}
        name="contactPhone"
        render={({ field }) => (
          <PhoneField
            id="cv-contact-phone"
            label="Teléfono del contacto"
            value={field.value ?? ""}
            onChange={field.onChange}
            disabled={disabled}
            error={errors.contactPhone?.message}
            footer={
              <ValueChoices
                values={chosen?.phones ?? []}
                current={phone}
                onPick={pick("contactPhone")}
                disabled={disabled}
              />
            }
          />
        )}
      />
      <FormField
        label="Dirección"
        htmlFor="cv-contact-address"
        hint="La de la sucursal del contacto o, si no tiene, la dirección general del cliente; puedes corregirla."
        error={errors.contactAddress?.message}
        className="sm:col-span-2 lg:col-span-4"
      >
        <Input
          id="cv-contact-address"
          disabled={disabled}
          {...register("contactAddress")}
        />
      </FormField>
    </HeaderSection>
  );
}
