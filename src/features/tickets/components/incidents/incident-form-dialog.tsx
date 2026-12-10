// src/features/tickets/components/incidents/incident-form-dialog.tsx
// Diálogo para crear un incidente mayor o editarlo mientras está activo (AGENTS.md §2.6, decisión 2026-12-10).
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Pencil, Siren } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFormState } from "react-hook-form";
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
import { createMajorIncident } from "../../actions/create-major-incident";
import { updateMajorIncident } from "../../actions/update-major-incident";
import type { IncidentFormOptions } from "../../queries/get-incident-form-options";
import {
  type MajorIncidentInput,
  majorIncidentSchema,
} from "../../schemas/major-incident-schemas";
import { IncidentFormFields } from "./incident-form-fields";

type Props = {
  options: Pick<IncidentFormOptions, "areas" | "technologies">;
  // Con incidente se edita; sin él se crea uno nuevo.
  incident?: { id: string; values: MajorIncidentInput };
};

const EMPTY: MajorIncidentInput = {
  title: "",
  publicDescription: "",
  internalNotes: "",
  technologyId: null,
  areaIds: [],
  priority: "ALTA",
};

export function IncidentFormDialog({ options, incident }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<MajorIncidentInput>({
    resolver: zodResolver(majorIncidentSchema),
    defaultValues: incident?.values ?? EMPTY,
  });
  const { isSubmitting } = useFormState({ control: form.control });

  async function onSubmit(values: MajorIncidentInput) {
    setServerError(null);
    if (incident) {
      const result = await updateMajorIncident({
        ...values,
        incidentId: incident.id,
      });
      if (!result.ok) return setServerError(result.error.message);
      setOpen(false);
      return router.refresh();
    }
    const result = await createMajorIncident(values);
    if (!result.ok) return setServerError(result.error.message);
    router.push(`/tickets/incidentes/${result.data.incidentId}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant={incident ? "outline" : "default"} />}
      >
        {incident ? (
          <Pencil aria-hidden="true" />
        ) : (
          <Siren aria-hidden="true" />
        )}
        {incident ? "Editar" : "Nuevo incidente"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {incident ? "Editar incidente" : "Nuevo incidente mayor"}
          </DialogTitle>
          <DialogDescription>
            Agrupa los tickets de los clientes afectados por una misma falla.
            Sus horas, bolsas y SLA siguen en cada ticket.
          </DialogDescription>
        </DialogHeader>
        <form id="incident-form" onSubmit={form.handleSubmit(onSubmit)}>
          <IncidentFormFields form={form} options={options} />
        </form>
        {serverError && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        )}
        <DialogFooter>
          <Button type="submit" form="incident-form" disabled={isSubmitting}>
            {isSubmitting && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {incident ? "Guardar cambios" : "Crear incidente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
