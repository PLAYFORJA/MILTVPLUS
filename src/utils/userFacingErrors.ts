const AUTH_ERROR_RULES: Array<{ pattern: RegExp; message: string }> = [
  { pattern: /invalid login credentials|invalid credentials|email or password/i, message: 'El correo o la contraseña no son correctos.' },
  { pattern: /user already registered|already been registered|email.*already/i, message: 'Ya existe una cuenta con ese correo. Probá iniciar sesión o recuperar la contraseña.' },
  { pattern: /email not confirmed|email.*not.*confirm/i, message: 'Todavía tenés que confirmar tu correo. Revisá tu bandeja de entrada y correo no deseado.' },
  { pattern: /password.*(weak|short|least)|weak password|password should/i, message: 'La contraseña no cumple los requisitos de seguridad. Usá al menos 12 caracteres.' },
  { pattern: /rate limit|too many requests|too many attempts/i, message: 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.' },
  { pattern: /network|fetch failed|failed to fetch|timeout|timed out|load failed/i, message: 'No pudimos conectar con el servicio. Revisá tu conexión e intentá nuevamente.' },
  { pattern: /otp|totp|mfa|authenticator|challenge|factor/i, message: 'No se pudo verificar el código de seguridad. Revisá el código e intentá nuevamente.' },
  { pattern: /session.*(missing|expired)|jwt expired|not authenticated/i, message: 'Tu sesión venció. Volvé a iniciar sesión e intentá nuevamente.' },
  { pattern: /email.*(invalid|address)/i, message: 'Revisá que el correo electrónico esté escrito correctamente.' },
];

export function getUserFacingAuthError(error: unknown, fallback: string): string {
  const raw = typeof error === 'string'
    ? error
    : error instanceof Error
      ? error.message
      : '';
  const safe = raw.trim();
  if (!safe) return fallback;
  const match = AUTH_ERROR_RULES.find((rule) => rule.pattern.test(safe));
  return match?.message || fallback;
}

export function getUserFacingServiceError(error: unknown, fallback: string): string {
  const raw = typeof error === 'string'
    ? error
    : error instanceof Error
      ? error.message
      : '';
  const safe = raw.trim();
  if (!safe) return fallback;
  if (/MFA_REQUIRED/i.test(safe)) return 'Completá la verificación en dos pasos para continuar.';
  if (/SESSION_REQUIRED|jwt expired|not authenticated/i.test(safe)) return 'Iniciá sesión nuevamente para continuar.';
  if (/network|fetch failed|failed to fetch|timeout|timed out|load failed/i.test(safe)) {
    return 'No pudimos conectar con el servicio. Revisá tu conexión e intentá nuevamente.';
  }
  return fallback;
}
