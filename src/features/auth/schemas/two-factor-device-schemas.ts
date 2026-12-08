// src/features/auth/schemas/two-factor-device-schemas.ts
// Alta, confirmación y baja propia de un dispositivo del segundo factor (AGENTS.md ADR-05).
import { z } from "zod";

const code = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(
    z.string().regex(/^\d{6}$/, "Escribe los 6 dígitos que muestra la app."),
  );

export const startDeviceSchema = z.object({
  password: z.string().min(1, "Escribe tu contraseña."),
  name: z
    .string()
    .trim()
    .min(2, "Ponle un nombre al dispositivo (p. ej., «Celular de Ana»).")
    .max(60, "Máximo 60 caracteres."),
  // POR QUÉ: con dispositivos ya registrados, sumar otro exige un código de uno de ellos.
  currentCode: z.union([z.literal(""), code]),
});

export type StartDeviceInput = z.input<typeof startDeviceSchema>;

export const confirmDeviceSchema = z.object({ deviceId: z.uuid(), code });

export type ConfirmDeviceInput = z.input<typeof confirmDeviceSchema>;

export const removeOwnDeviceSchema = z.object({
  deviceId: z.uuid(),
  password: z.string().min(1, "Escribe tu contraseña."),
});

export type RemoveOwnDeviceInput = z.input<typeof removeOwnDeviceSchema>;

export const forgetBrowsersSchema = z.object({
  password: z.string().min(1, "Escribe tu contraseña."),
});

export type ForgetBrowsersInput = z.input<typeof forgetBrowsersSchema>;
