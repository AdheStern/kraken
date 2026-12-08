// src/features/admin/components/customer-account-panel.tsx
// Ficha de la cuenta de un cliente: su empresa, qué puede hacer en el portal, cambio de contraseña y
// restablecimiento del segundo factor (§2.11, ADR-05).
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { MAX_TWO_FACTOR_DEVICES } from "@/server/security/two-factor-policy";
import { updateCustomerAccount } from "../actions/update-customer-account";
import type { CustomerAccountView } from "../types";
import { CustomerDevices } from "./customer-devices";
import { LabeledInput } from "./labeled-input";
import { type PortalAccess, PortalAccessFields } from "./portal-access-fields";
import { useAdminAction } from "./use-admin-action";

export function CustomerAccountPanel({
  userId,
  account,
}: {
  userId: string;
  account: CustomerAccountView;
}) {
  const { isPending, error, run } = useAdminAction();
  const [saved, setSaved] = useState(false);
  const [password, setPassword] = useState("");
  const [access, setAccess] = useState<PortalAccess>(account);
  const [resetSecondFactor, setResetSecondFactor] = useState(false);

  async function save() {
    setSaved(false);
    const ok = await run(() =>
      updateCustomerAccount({ userId, password, resetSecondFactor, ...access }),
    );
    if (ok) {
      setPassword("");
      setResetSecondFactor(false);
    }
    setSaved(ok);
  }

  return (
    <form
      className="kr-surface grid gap-4 rounded-xl p-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <p className="text-sm sm:col-span-2">
        Cuenta del portal de{" "}
        <span className="font-medium">{account.customerName}</span>. Ve solo
        Inicio y los tickets de su empresa.
      </p>
      <PortalAccessFields value={access} onChange={setAccess} />
      <LabeledInput
        label="Contraseña nueva (vacía = no cambiar; la cambia al entrar)"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
        className="sm:col-span-2"
      />
      <div className="grid gap-1 sm:col-span-2">
        <p className="text-sm">
          Segundo factor:{" "}
          <span className="font-medium">
            {account.hasSecondFactor
              ? `activo en ${account.devices.length} de ${MAX_TWO_FACTOR_DEVICES} dispositivos`
              : "sin registrar (lo registra al entrar)"}
          </span>
        </p>
        {account.devices.length > 0 && (
          <CustomerDevices userId={userId} devices={account.devices} />
        )}
        {account.hasSecondFactor && (
          <Label className="flex items-center gap-2 font-normal">
            <Checkbox
              checked={resetSecondFactor}
              onCheckedChange={(checked) =>
                setResetSecondFactor(checked === true)
              }
            />
            Restablecer el segundo factor (quita todos sus dispositivos y
            códigos de respaldo; lo registra de nuevo al entrar)
          </Label>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={isPending}>
          {isPending && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Guardar cambios
        </Button>
        {saved && !error && (
          <output className="text-sm text-muted-foreground">
            Guardado. Si cambiaste la contraseña o restableciste el segundo
            factor, sus sesiones abiertas se cerraron.
          </output>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
