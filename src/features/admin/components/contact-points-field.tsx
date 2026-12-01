// src/features/admin/components/contact-points-field.tsx
// Varios correos o teléfonos (decisión 2026-12-01): una fila por dato con la estrella de principal (la que prellena
// el CV y la documentación), su tipo de la lista fija u «Otro» con etiqueta libre, el valor y quitar; «Agregar» suma
// filas hasta el máximo. El teléfono se escribe con su país, como en todo Kraken.
"use client";

import { Plus, Star, Trash2 } from "lucide-react";
import { PhoneField } from "@/components/forms/phone-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { cn } from "@/lib/utils";
import {
  blankContactPoint,
  type ContactPointDraft,
  type ContactPointType,
  contactPointTypeOptions,
} from "../contact-point-drafts";
import {
  type ContactChannel,
  MAX_CONTACT_POINTS,
} from "../schemas/contact-points-schema";

type Props = {
  channel: ContactChannel;
  rows: ContactPointDraft[];
  onChange: (rows: ContactPointDraft[]) => void;
  readOnly?: boolean;
  className?: string;
};

const NOUN = { PHONE: "Teléfono", EMAIL: "Correo" } as const;

export function ContactPointsField(props: Props) {
  const { channel, rows, onChange, readOnly } = props;
  const noun = NOUN[channel];
  const update = (key: string, patch: Partial<ContactPointDraft>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const makePrimary = (key: string) =>
    onChange(rows.map((r) => ({ ...r, isPrimary: r.key === key })));
  const remove = (row: ContactPointDraft) => {
    const rest = rows.filter((r) => r.key !== row.key);
    // REGLA: siempre queda una principal mientras haya filas.
    if (row.isPrimary && rest[0]) rest[0] = { ...rest[0], isPrimary: true };
    onChange(rest.length ? rest : [blankContactPoint(true)]);
  };

  return (
    <fieldset className={cn("grid gap-2", props.className)}>
      <legend className="mb-1.5 text-[13px] text-muted-foreground">
        {channel === "PHONE" ? "Teléfonos" : "Correos"}
      </legend>
      {rows.map((row, index) => {
        const n = index + 1;
        return (
          <div
            key={row.key}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[auto_9rem_minmax(0,1fr)_auto]"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly}
              aria-pressed={row.isPrimary}
              aria-label={`${noun} ${n} como principal`}
              title={row.isPrimary ? "Principal" : "Marcar como principal"}
              onClick={() => makePrimary(row.key)}
            >
              <Star
                aria-hidden="true"
                className={cn(row.isPrimary && "fill-current text-primary")}
              />
            </Button>
            <div className="grid gap-2">
              <OptionSelect
                value={row.type}
                options={contactPointTypeOptions(channel)}
                emptyLabel="Sin tipo"
                aria-label={`Tipo del ${noun.toLowerCase()} ${n}`}
                disabled={readOnly}
                onValueChange={(type) =>
                  update(row.key, { type: type as ContactPointType | null })
                }
                className="h-9 w-full"
              />
              {row.type === "OTRO" && (
                <Input
                  aria-label={`Etiqueta del ${noun.toLowerCase()} ${n}`}
                  placeholder="Etiqueta"
                  maxLength={40}
                  value={row.label}
                  disabled={readOnly}
                  onChange={(e) => update(row.key, { label: e.target.value })}
                />
              )}
            </div>
            {channel === "PHONE" ? (
              <PhoneField
                label={`${noun} ${n}`}
                hideLabel
                value={row.value}
                disabled={readOnly}
                onChange={(value) => update(row.key, { value })}
                className="col-span-3 order-last sm:order-none sm:col-span-1"
              />
            ) : (
              <Input
                type="email"
                aria-label={`${noun} ${n}`}
                value={row.value}
                disabled={readOnly}
                onChange={(e) => update(row.key, { value: e.target.value })}
                className="col-span-3 order-last sm:order-none sm:col-span-1"
              />
            )}
            {!readOnly && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar el ${noun.toLowerCase()} ${n}`}
                onClick={() => remove(row)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
          </div>
        );
      })}
      {!readOnly && rows.length < MAX_CONTACT_POINTS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() => onChange([...rows, blankContactPoint(false)])}
        >
          <Plus aria-hidden="true" />
          Agregar {noun.toLowerCase()}
        </Button>
      )}
    </fieldset>
  );
}
