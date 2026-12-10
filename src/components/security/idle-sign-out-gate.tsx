// src/components/security/idle-sign-out-gate.tsx
// Activa el cierre por inactividad solo en las cuentas con contraseña: las del portal y la de emergencia
// (AGENTS.md §2.11, ADR-05; R5). El plazo es el parámetro auth.inactividad_min [CONFIRMAR].
import { getIntParameter } from "@/server/parameters";
import { managesOwnSecondFactor } from "@/server/session";
import { IdleSignOut } from "./idle-sign-out";

// POR QUÉ: un plazo holgado evita cerrar la sesión a quien solo hizo una pausa (decisión 2026-12-10).
const DEFAULT_MINUTES = 60;

export async function IdleSignOutGate() {
  if (!(await managesOwnSecondFactor())) return null;
  const minutes = await getIntParameter(
    "auth.inactividad_min",
    DEFAULT_MINUTES,
  );
  return <IdleSignOut timeoutMinutes={Math.max(2, minutes)} />;
}
