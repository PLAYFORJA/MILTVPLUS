export const FOUR_DIGIT_PIN_REGEX = /^\d{4}$/;


export function sanitizeDigits(value: string, maxLength: number): string {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function isValidFourDigitPin(value: string): boolean {
  return FOUR_DIGIT_PIN_REGEX.test(value);
}

/** Decodes URL path text without allowing malformed percent escapes to abort an import. */
export function decodeUriComponentSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
