// src/features/tickets/components/docs/ticket-lesson-dialog.tsx
// Escribir una lección aprendida desde un ticket resuelto o cerrado, en una fase de un proyecto enlazado; la
// lección recuerda su ticket (AGENTS.md §2.10; decisión 2026-12-09).
"use client";

import { Lightbulb, LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { LessonEditor } from "@/features/documentation/components/lessons/lesson-editor";
import { createTicketLesson } from "../../actions/create-ticket-lesson";
import type { TicketDocs } from "../../queries/get-ticket-docs";
import { useTicketAction } from "../use-ticket-action";

type Props = { ticketId: string; docs: TicketDocs };

export function TicketLessonDialog({ ticketId, docs }: Props) {
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [phaseId, setPhaseId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [markdown, setMarkdown] = useState("");
  const { run, isPending, error } = useTicketAction();
  const labelId = useId();

  function openChange(next: boolean) {
    setOpen(next);
    if (!next) return;
    setProjectId(docs.linked[0]?.id ?? null);
    setPhaseId(docs.phases[0]?.id ?? null);
    setTitle("");
    setMarkdown("");
  }

  async function save() {
    if (!projectId || !phaseId) return;
    const saved = await run(() =>
      createTicketLesson({ ticketId, projectId, phaseId, title, markdown }),
    );
    if (saved) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={openChange}>
      <DialogTrigger render={<Button variant="outline" className="w-fit" />}>
        <Lightbulb aria-hidden="true" />
        Escribir lección aprendida
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Lección aprendida de este ticket</DialogTitle>
          <DialogDescription>
            Se guarda como un .txt en la fase elegida del proyecto y recuerda
            este ticket.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Proyecto" required htmlFor="ticket-lesson-project">
            <OptionSelect
              id="ticket-lesson-project"
              value={projectId}
              options={docs.linked}
              onValueChange={setProjectId}
            />
          </FormField>
          <FormField label="Fase" required htmlFor="ticket-lesson-phase">
            <OptionSelect
              id="ticket-lesson-phase"
              value={phaseId}
              options={docs.phases}
              onValueChange={setPhaseId}
            />
          </FormField>
          <FormField
            label="Título"
            required
            htmlFor="ticket-lesson-title"
            className="sm:col-span-2"
          >
            <Input
              id="ticket-lesson-title"
              value={title}
              maxLength={120}
              placeholder="Ej.: Validar la energía del rack antes del corte"
              onChange={(event) => setTitle(event.target.value)}
            />
          </FormField>
          <div className="grid gap-1.5 sm:col-span-2">
            <span id={labelId} className="text-[13px] text-muted-foreground">
              Qué pasó, qué aprendimos y qué haremos distinto
            </span>
            {open && (
              <LessonEditor
                labelledBy={labelId}
                initialMarkdown=""
                onChange={setMarkdown}
              />
            )}
          </div>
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
            onClick={save}
            disabled={
              isPending || !projectId || !phaseId || markdown.trim() === ""
            }
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar lección
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
