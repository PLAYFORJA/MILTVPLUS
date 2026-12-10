export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const FOUR_DIGIT_PIN_REGEX = /^\d{4}$/;
export const SIX_DIGIT_CODE_REGEX = /^\d{6}$/;

export function isValidEmail(value: string): boolean {
  const normalized = value.trim();
  return normalized.length > 0 && EMAIL_REGEX.test(normalized);
}

export function sanitizeDigits(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function isValidFourDigitPin(value: string): boolean {
  return FOUR_DIGIT_PIN_REGEX.test(value);
}

export function isValidSixDigitCode(value: string): boolean {
  return SIX_DIGIT_CODE_REGEX.test(value);
}
