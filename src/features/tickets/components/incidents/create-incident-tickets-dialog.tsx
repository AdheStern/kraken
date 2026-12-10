// src/features/tickets/components/incidents/create-incident-tickets-dialog.tsx
// «Crear tickets para clientes»: un ticket por cliente elegido con el título, la descripción pública, las áreas y la
// prioridad del incidente, todos en la ciudad y con el encargado que se elijan (AGENTS.md §2.6).
"use client";

import { LoaderCircle, TicketPlus } from "lucide-react";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { CatalogMultiCombobox } from "@/components/forms/catalog-multi-combobox";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OptionSelect } from "@/components/ui/option-select";
import { createIncidentTickets } from "../../actions/create-incident-tickets";
import type { IncidentFormOptions } from "../../queries/get-incident-form-options";
import { MODALITY_LABELS } from "../../ticket-labels";
import { useTicketAction } from "../use-ticket-action";

type Props = {
  incidentId: string;
  areaIds: string[];
  options: Pick<IncidentFormOptions, "customers" | "cities" | "engineers">;
};
type Modality = "H8X5" | "H24X7";
const MODALITIES = Object.entries(MODALITY_LABELS).map(([id, label]) => ({
  id,
  label,
}));

export function CreateIncidentTicketsDialog({
  incidentId,
  areaIds,
  options,
}: Props) {
  const [open, setOpen] = useState(false);
  const [customerIds, setCustomerIds] = useState<string[]>([]);
  const [cityId, setCityId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [slaModality, setSlaModality] = useState<Modality>("H8X5");
  const { run, isPending, error } = useTicketAction();
  // REGLA: el encargado es un ingeniero de un área del incidente o sin área (§2.6, isTicketEngineer).
  const engineers = options.engineers.filter(
    (e) => e.areaIds === null || e.areaIds.some((a) => areaIds.includes(a)),
  );

  async function submit() {
    if (!cityId) return;
    const input = { incidentId, customerIds, cityId, ownerId, slaModality };
    if (await run(() => createIncidentTickets(input))) {
      setCustomerIds([]);
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <TicketPlus aria-hidden="true" />
        Crear tickets para clientes
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Crear tickets para clientes</DialogTitle>
          <DialogDescription>
            Un ticket por cliente con el título, la descripción pública, las
            áreas y la prioridad del incidente. Si uno falla, no se crea
            ninguno.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Clientes"
            required
            htmlFor="incident-customers"
            className="sm:col-span-2"
          >
            <CatalogMultiCombobox
              id="incident-customers"
              options={options.customers}
              value={customerIds}
              onChange={setCustomerIds}
              placeholder="Nombre o NIT"
            />
          </FormField>
          <FormField label="Ciudad" required htmlFor="incident-city">
            <CatalogCombobox
              id="incident-city"
              options={options.cities}
              value={cityId}
              onChange={setCityId}
              placeholder="Donde se atiende"
            />
          </FormField>
          <FormField label="SLA" required htmlFor="incident-sla">
            <OptionSelect
              id="incident-sla"
              value={slaModality}
              options={MODALITIES}
              onValueChange={(v) => v && setSlaModality(v as Modality)}
            />
          </FormField>
          <FormField
            label="Encargado"
            htmlFor="incident-owner"
            className="sm:col-span-2"
          >
            <CatalogCombobox
              id="incident-owner"
              options={engineers}
              value={ownerId}
              onChange={setOwnerId}
              clearable
              placeholder="Sin encargado por ahora"
            />
          </FormField>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            onClick={submit}
            disabled={customerIds.length === 0 || !cityId || isPending}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {customerIds.length > 1
              ? `Crear ${customerIds.length} tickets`
              : "Crear ticket"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
