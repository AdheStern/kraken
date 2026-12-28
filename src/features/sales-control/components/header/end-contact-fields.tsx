// src/features/sales-control/components/header/end-contact-fields.tsx
// Campos del contacto de soporte y licencias con la cadena rota: elegirlo del catálogo prellena nombre, correo,
// teléfono y dirección, que quedan editables (AGENTS.md §2.1, decisión 2026-11-16).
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
import { NewContactButton } from "./new-contact-button";

type Props = {
  form: UseFormReturn<CvHeaderInput>;
  contacts: CvContactOption[];
  newContact: CvNewContact | null;
  isLoading: boolean;
  disabled: boolean;
};

export function EndContactFields({
  form,
  contacts,
  newContact,
  isLoading,
  disabled,
}: Props) {
  const { register, setValue, control } = form;
  const { errors } = useFormState({ control: form.control });
  const name = useWatch({ control, name: "endContactName" });
  const email = useWatch({ control, name: "endContactEmail" }) ?? "";
  const phone = useWatch({ control, name: "endContactPhone" }) ?? "";
  const choose =
    (field: "endContactEmail" | "endContactPhone") => (value: string) =>
      setValue(field, value, { shouldDirty: true });
  // POR QUÉ: la versión guarda la copia del contacto, no su id; el elegido se reconoce por el nombre.
  const chosen = contacts.find((c) => c.name === name.trim()) ?? null;

  function fill(contact: CvContactOption | undefined) {
    // POR QUÉ: sin dirección de sucursal queda vacía y el servidor pone la general del cliente final.
    const values = toContactValues(contact, "");
    const dirty = { shouldDirty: true };
    setValue("endContactName", values.name, dirty);
    setValue("endContactEmail", values.email, dirty);
    setValue("endContactPhone", values.phone, dirty);
    setValue("endContactAddress", values.address, dirty);
  }

  const text = (
    field: "endContactName" | "endContactAddress",
    label: string,
    className?: string,
  ) => (
    <FormField
      label={label}
      htmlFor={`cv-${field}`}
      error={errors[field]?.message}
      className={className}
    >
      <Input id={`cv-${field}`} disabled={disabled} {...register(field)} />
    </FormField>
  );

  return (
    <>
      <FormField
        label="Contacto registrado"
        htmlFor="cv-end-contact"
        hint={
          isLoading
            ? "Cargando los contactos del cliente final…"
            : contacts.length === 0
              ? newContact
                ? "Sin contactos en el catálogo: créalo con «+» o escríbelo al lado."
                : "Sin contactos en el catálogo: escríbelo al lado."
              : "Elegirlo llena nombre, correo, teléfono y dirección."
        }
      >
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <CatalogCombobox
              id="cv-end-contact"
              options={contacts}
              value={chosen?.id ?? null}
              onChange={(id) => fill(contacts.find((c) => c.id === id))}
              disabled={disabled || isLoading || contacts.length === 0}
              placeholder="Buscar contacto"
            />
          </div>
          {newContact && !disabled && (
            <NewContactButton newContact={newContact} onCreated={fill} />
          )}
        </div>
      </FormField>
      {text("endContactName", "Nombre del contacto")}
      <FormField
        label="Correo del contacto"
        htmlFor="cv-endContactEmail"
        error={errors.endContactEmail?.message}
      >
        <Input
          id="cv-endContactEmail"
          type="email"
          disabled={disabled}
          {...register("endContactEmail")}
        />
        <ValueChoices
          values={chosen?.emails ?? []}
          current={email}
          onPick={choose("endContactEmail")}
          disabled={disabled}
        />
      </FormField>
      <Controller
        control={form.control}
        name="endContactPhone"
        render={({ field }) => (
          <PhoneField
            id="cv-endContactPhone"
            label="Teléfono del contacto"
            value={field.value ?? ""}
            onChange={field.onChange}
            disabled={disabled}
            error={errors.endContactPhone?.message}
            footer={
              <ValueChoices
                values={chosen?.phones ?? []}
                current={phone}
                onPick={choose("endContactPhone")}
                disabled={disabled}
              />
            }
          />
        )}
      />
      {text("endContactAddress", "Dirección", "sm:col-span-2 lg:col-span-4")}
    </>
  );
}
