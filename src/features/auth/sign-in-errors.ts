// src/features/auth/sign-in-errors.ts
// Traduce los errores de Better Auth (códigos y estados HTTP) a mensajes que dicen qué hacer.

type SignInError = { status?: number; code?: string };

const MESSAGES = {
  invalidCredentials: "Correo o contraseña incorrectos.",
  tooManyAttempts: "Demasiados intentos. Espera un minuto e intenta de nuevo.",
  accountDisabled:
    "Tu cuenta está desactivada. Contacta al administrador del sistema.",
  microsoft:
    "No pudimos validar tu cuenta de Microsoft. Intenta de nuevo o contacta al administrador del sistema.",
  unexpected:
    "No pudimos iniciar sesión. Revisa tu conexión e intenta de nuevo.",
} as const;

export function toAdminSignInMessage(error: SignInError): string {
  if (error.status === 429) return MESSAGES.tooManyAttempts;
  if (error.code === "ACCOUNT_DISABLED") return MESSAGES.accountDisabled;
  if (error.status === 401 || error.status === 400)
    return MESSAGES.invalidCredentials;
  return MESSAGES.unexpected;
}

const SECOND_FACTOR_MESSAGES: Record<string, string> = {
  INVALID_CODE:
    "El código no coincide. Escribe el que muestra ahora tu app autenticadora.",
  INVALID_BACKUP_CODE:
    "Ese código de respaldo no es válido o ya se usó. Prueba con otro.",
  ACCOUNT_TEMPORARILY_LOCKED:
    "Demasiados códigos incorrectos. La cuenta quedó bloqueada 15 minutos.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
    "Demasiados intentos. Vuelve a entrar con tu correo y contraseña.",
  INVALID_TWO_FACTOR_COOKIE:
    "Pasaron más de 10 minutos. Vuelve a entrar con tu correo y contraseña.",
  INVALID_PASSWORD: "La contraseña no es correcta.",
};

export function toSecondFactorMessage(error: SignInError): string {
  const known = error.code ? SECOND_FACTOR_MESSAGES[error.code] : undefined;
  if (known) return known;
  if (error.status === 429) return MESSAGES.tooManyAttempts;
  return MESSAGES.unexpected;
}

// TRAMPA: el callback OAuth devuelve el código en `?error=` con formatos variables (snake o mayúsculas).
export function toOAuthErrorMessage(code: string): string {
  if (/disabled/i.test(code)) return MESSAGES.accountDisabled;
  return MESSAGES.microsoft;
}
