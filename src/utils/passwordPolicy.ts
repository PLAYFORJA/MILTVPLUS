export const MIN_NEW_PASSWORD_LENGTH = 12;

export const NEW_PASSWORD_POLICY_MESSAGE =
  'La nueva contraseña debe tener al menos 12 caracteres. Usá una frase única y no la reutilices.';

/**
 * Client-side guard for passwords created or changed in MILTVPLUS.
 * Existing sign-in credentials are intentionally not subject to this check.
 */
export function getNewPasswordPolicyError(password: string): string | null {
  return password.length >= MIN_NEW_PASSWORD_LENGTH ? null : NEW_PASSWORD_POLICY_MESSAGE;
}
