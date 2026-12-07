// src/features/auth/schemas/change-password-schema.ts
// Cambio de la contraseña propia en el portal de clientes (AGENTS.md §2.11); el mismo zod valida el formulario
// y la action. La nueva sigue la regla del alta: 12+ caracteres.
import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Escribe tu contraseña actual."),
    newPassword: z
      .string()
      .min(12, "La contraseña nueva necesita al menos 12 caracteres.")
      .max(128, "Máximo 128 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Las dos contraseñas nuevas no coinciden.",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "La contraseña nueva debe ser distinta de la actual.",
  });

export type ChangePasswordInput = z.input<typeof changePasswordSchema>;
