// src/features/customers/components/personal-contact-card.tsx
// Correos y teléfonos personales de la persona (decisión 2026-12-01): solo para quien gestiona el catálogo
// comercial. Se ven como texto y se editan en el lugar, con las mismas listas que el puesto.
"use client";

import { LoaderCircle, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ContactPointsField } from "@/features/admin/components/contact-points-field";
import { useAdminAction } from "@/features/admin/components/use-admin-action";
import {
  contactPointsText,
  fromContactPointDrafts,
  toContactPointDrafts,
} from "@/features/admin/contact-point-drafts";
import type { ContactPoint } from "@/features/admin/schemas/contact-points-schema";
import { updateContactPersonPersonal } from "../actions/update-contact-person-personal";

type Props = {
  personId: string;
  emails: ContactPoint[];
  phones: ContactPoint[];
};

export function PersonalContactCard({ personId, emails, phones }: Props) {
  const router = useRouter();
  const { isPending, error, run } = useAdminAction();
  const [editing, setEditing] = useState(false);
  const [emailRows, setEmailRows] = useState(() =>
    toContactPointDrafts(emails),
  );
  const [phoneRows, setPhoneRows] = useState(() =>
    toContactPointDrafts(phones),
  );
  const text = [contactPointsText(emails), contactPointsText(phones)]
    .filter(Boolean)
    .join(" · ");

  async function save() {
    const ok = await run(() =>
      updateContactPersonPersonal({
        personId,
        emails: fromContactPointDrafts(emailRows),
        phones: fromContactPointDrafts(phoneRows),
      }),
    );
    if (!ok) return;
    setEditing(false);
    router.refresh();
  }

  return (
    <section
      className="kr-solid grid gap-3 rounded-xl p-5"
      aria-labelledby="datos-personales"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="datos-personales" className="text-sm font-medium">
          Datos personales
        </h2>
        {!editing && (
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden="true" />
            Editar
          </Button>
        )}
      </div>
      {!editing ? (
        <p className="text-sm text-muted-foreground">
          {text ||
            "Sin correos ni teléfonos personales. Solo los ven Administración y el administrador del sistema."}
        </p>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <ContactPointsField
            channel="EMAIL"
            rows={emailRows}
            onChange={setEmailRows}
          />
          <ContactPointsField
            channel="PHONE"
            rows={phoneRows}
            onChange={setPhoneRows}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Guardar
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditing(false)}
            >
              Cancelar
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
