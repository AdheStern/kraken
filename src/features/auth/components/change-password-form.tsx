// src/features/auth/components/change-password-form.tsx
// Formulario para que la cuenta de un cliente cambie su contraseña (AGENTS.md §2.11); al terminar lo confirma.
"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeOwnPassword } from "../actions/change-own-password";
import {
  type ChangePasswordInput,
  changePasswordSchema,
} from "../schemas/change-password-schema";

type Field = keyof ChangePasswordInput;

const FIELDS: { name: Field; label: string; autoComplete: string }[] = [
  {
    name: "currentPassword",
    label: "Contraseña actual",
    autoComplete: "current-password",
  },
  {
    name: "newPassword",
    label: "Contraseña nueva",
    autoComplete: "new-password",
  },
  {
    name: "confirmPassword",
    label: "Repite la contraseña nueva",
    autoComplete: "new-password",
  },
];

const EMPTY: ChangePasswordInput = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export function ChangePasswordForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isDone, setIsDone] = useState(false);

  async function submit() {
    setFailure(null);
    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setIsPending(true);
    const result = await changeOwnPassword(parsed.data);
    setIsPending(false);
    if (!result.ok) {
      setFailure(result.error.message);
      return;
    }
    setValues(EMPTY);
    setIsDone(true);
  }

  if (isDone)
    return (
      <div className="kr-surface grid max-w-md gap-3 rounded-xl p-5 text-sm">
        <output>
          Listo: tu contraseña cambió. Las sesiones abiertas en otros equipos se
          cerraron.
        </output>
        <Link
          href="/cliente"
          className={buttonVariants({ className: "justify-self-start" })}
        >
          Ir al inicio
        </Link>
      </div>
    );

  return (
    <form
      className="kr-surface grid max-w-md gap-4 rounded-xl p-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {FIELDS.map((f) => (
        <FormField
          key={f.name}
          label={f.label}
          htmlFor={`password-${f.name}`}
          error={errors[f.name]}
          hint={
            f.name === "newPassword" ? "Al menos 12 caracteres." : undefined
          }
          required
        >
          <Input
            id={`password-${f.name}`}
            type="password"
            autoComplete={f.autoComplete}
            aria-required
            aria-invalid={errors[f.name] ? true : undefined}
            aria-describedby={
              errors[f.name] ? `password-${f.name}-error` : undefined
            }
            value={values[f.name]}
            onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
          />
        </FormField>
      ))}
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
      <Button type="submit" disabled={isPending} className="justify-self-start">
        {isPending && (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        Cambiar contraseña
      </Button>
    </form>
  );
}

function toFieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0] as Field;
    errors[field] ??= issue.message;
  }
  return errors;
}
