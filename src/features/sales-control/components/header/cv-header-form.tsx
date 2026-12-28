// src/features/sales-control/components/header/cv-header-form.tsx
// Cabecera plegable del editor de CV: la edita el comercial en el borrador y gerentes y Administración en cualquier
// estado; los TC, solo el comercial en el borrador y Administración (AGENTS.md §5 Editor de CV, §2.3).
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFormState } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { updateCvHeader } from "../../actions/update-cv-header";
import { isEndContactLinked } from "../../customer-snapshot";
import {
  type CvHeaderInput,
  cvHeaderSchema,
} from "../../schemas/cv-header-schema";
import type {
  CvContactOption,
  CvEditorHeader,
  CvFormOptions,
  CvNewContact,
} from "../../types";
import { HeaderCommercial } from "./header-commercial";
import { HeaderCustomer } from "./header-customer";
import { HeaderEndCustomer } from "./header-end-customer";
import { HeaderGeneral } from "./header-general";

type Props = {
  header: CvEditorHeader;
  options: CvFormOptions;
  contacts: CvContactOption[];
  newContact: CvNewContact | null;
  canEdit: boolean;
  fxLocked: boolean;
  maxFxDeviationPct: string;
  defaultOpen: boolean;
};

type SaveState =
  | { kind: "idle" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

export function CvHeaderForm({
  header,
  options,
  contacts,
  newContact,
  canEdit,
  fxLocked,
  maxFxDeviationPct,
  defaultOpen,
}: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const form = useForm<CvHeaderInput>({
    resolver: zodResolver(cvHeaderSchema),
    defaultValues: toFormValues(header),
  });
  const { isSubmitting, isDirty } = useFormState({ control: form.control });

  async function onSubmit(values: CvHeaderInput) {
    const result = await updateCvHeader(values);
    if (!result.ok)
      return setSaveState({ kind: "error", message: result.error.message });
    // TRAMPA: reset() vacía los campos registrados y cuenta con que register() se vuelva a llamar al renderizar;
    // el React Compiler lo memoriza y lo escrito después del primer guardado se perdía. keepFieldsRef los conserva.
    form.reset(values, { keepFieldsRef: true });
    setSaveState({ kind: "saved" });
    // POR QUÉ: el TC guardado cambia los montos en Bs de la grilla, que se recalcula con datos del servidor.
    router.refresh();
  }

  return (
    <Collapsible
      data-tour="cv-cabecera"
      open={isOpen}
      onOpenChange={setIsOpen}
      className="kr-surface rounded-xl"
    >
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-5 py-3.5 text-left text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        Cabecera
        <span className="font-normal text-muted-foreground">
          · cliente, personas, orden y tipo de cambio
        </span>
        <ChevronDown
          className="ml-auto size-4 transition-transform data-[open=true]:rotate-180"
          data-open={isOpen}
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-6 border-t px-5 py-5"
        >
          <HeaderGeneral form={form} options={options} disabled={!canEdit} />
          <HeaderCustomer
            form={form}
            contacts={contacts}
            newContact={newContact}
            disabled={!canEdit}
            customer={{
              name: header.customerName,
              taxId: header.customerTaxId,
              address: header.customerAddress,
            }}
          />
          <HeaderEndCustomer
            form={form}
            contacts={contacts}
            newContact={newContact}
            disabled={!canEdit}
            customerId={header.customerId}
          />
          <HeaderCommercial
            form={form}
            disabled={!canEdit}
            fxLocked={fxLocked}
            isDraft={header.status === "BORRADOR"}
            officialFxRate={header.officialFxRate}
            fxAdjustment={header.fxAdjustment}
            maxFxDeviationPct={maxFxDeviationPct}
          />
          {canEdit && (
            <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
              <p aria-live="polite" className="text-sm">
                {saveState.kind === "saved" && !isDirty && (
                  <span className="text-success">Cabecera guardada.</span>
                )}
                {saveState.kind === "error" && (
                  <span className="text-destructive">{saveState.message}</span>
                )}
                {isDirty && (
                  <span className="text-muted-foreground">
                    Hay cambios sin guardar.
                  </span>
                )}
              </p>
              <Button type="submit" disabled={isSubmitting || !isDirty}>
                {isSubmitting && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSubmitting ? "Guardando…" : "Guardar cabecera"}
              </Button>
            </div>
          )}
        </form>
      </CollapsibleContent>
    </Collapsible>
  );
}

function toFormValues(header: CvEditorHeader): CvHeaderInput {
  const contact = header.snapshot?.customer;
  const isLinked = isEndContactLinked(header.snapshot);
  const end = isLinked ? null : header.snapshot?.endCustomer;
  return {
    versionId: header.versionId,
    title: header.title,
    issuedOn: header.issuedOn,
    sellerIds: header.sellerIds,
    presalesIds: header.presalesIds,
    postsalesIds: header.postsalesIds,
    mainTechnologyId: header.mainTechnologyId,
    serviceTypeId: header.serviceTypeId,
    isNewTechnology: header.isNewTechnology,
    contactName: contact?.contactName ?? "",
    contactEmail: contact?.email ?? "",
    contactPhone: contact?.phone ?? "",
    contactAddress: contact?.address ?? header.customerAddress,
    endCustomerId: header.endCustomerId,
    endContactLinked: isLinked,
    endContactName: end?.contactName ?? "",
    endContactEmail: end?.email ?? "",
    endContactPhone: end?.phone ?? "",
    endContactAddress: end?.address ?? "",
    customerPoNumber: header.customerPoNumber,
    customerPoDate: header.customerPoDate,
    paymentTerms: header.paymentTerms,
    isForeignPayment: header.isForeignPayment,
    deliveryOn: header.deliveryOn,
    notes: header.notes,
    costFxRate: header.costFxRate,
    saleFxRate: header.saleFxRate,
  };
}
