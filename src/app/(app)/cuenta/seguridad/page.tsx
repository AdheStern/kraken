// src/app/(app)/cuenta/seguridad/page.tsx
// «Mi seguridad»: la cuenta con contraseña (portal o emergencia) ve, agrega y quita los dispositivos de su
// segundo factor, hasta 5, y la del portal, sus navegadores de confianza (AGENTS.md ADR-05). Fuera de /cliente
// para que la redirección del portal no la alcance.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { OwnDevicesList } from "@/features/auth/components/own-devices-list";
import { SecondFactorSetup } from "@/features/auth/components/second-factor-setup";
import { TrustedBrowsersCard } from "@/features/auth/components/trusted-browsers-card";
import { countOwnTrustedBrowsers } from "@/features/auth/queries/count-trusted-browsers";
import { listOwnDevices } from "@/features/auth/queries/list-own-devices";
import {
  MAX_TWO_FACTOR_DEVICES,
  TRUST_DEVICE_DAYS,
} from "@/server/security/two-factor-policy";
import { managesOwnSecondFactor, requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Mi seguridad" };

export default function SecurityPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const user = await requireUser();
  if (!(await managesOwnSecondFactor())) notFound();
  const devices = await listOwnDevices(user.id);
  const isFull = devices.length >= MAX_TWO_FACTOR_DEVICES;
  // REGLA: solo las cuentas del portal confían en un navegador; la de emergencia pide siempre el código.
  const trusted = user.customer ? await countOwnTrustedBrowsers(user.id) : null;
  return (
    <>
      <ModuleHeading
        title="Mi seguridad"
        description="Los teléfonos con la app autenticadora que dan el código al entrar. Si varias personas usan la cuenta, cada una registra el suyo."
      />
      <section className="grid gap-3" aria-labelledby="devices-title">
        <h2 id="devices-title" className="text-sm font-medium">
          {`Dispositivos registrados (${devices.length} de ${MAX_TWO_FACTOR_DEVICES})`}
        </h2>
        <OwnDevicesList devices={devices} />
      </section>
      <section
        className="kr-surface grid gap-4 rounded-xl p-5"
        aria-labelledby="add-device-title"
      >
        <h2 id="add-device-title" className="font-medium">
          Agregar un dispositivo
        </h2>
        {isFull ? (
          <p className="text-sm text-muted-foreground">
            Ya tienes {MAX_TWO_FACTOR_DEVICES} dispositivos. Quita uno para
            agregar otro.
          </p>
        ) : (
          <SecondFactorSetup
            needsCurrentCode={devices.length > 0}
            continueHref="/cuenta/seguridad"
          />
        )}
      </section>
      {trusted !== null && (
        <TrustedBrowsersCard count={trusted} days={TRUST_DEVICE_DAYS} />
      )}
    </>
  );
}
