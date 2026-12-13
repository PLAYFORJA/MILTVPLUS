export const DEFAULT_APP_TIME_ZONE = 'America/Argentina/Buenos_Aires';

function resolveValidTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0);
    return timeZone;
  } catch {
    return DEFAULT_APP_TIME_ZONE;
  }
}

function toValidDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** Format a timestamp using the timezone selected in MILTVPLUS settings. */
export function formatDateTimeInTimeZone(
  value: string | number | Date,
  timeZone: string,
  locale = 'es-AR',
): string {
  const date = toValidDate(value);
  if (!date) return 'Fecha no disponible';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: resolveValidTimeZone(timeZone),
  }).format(date);
}

/** Format only the clock time using the selected timezone. */
export function formatTimeInTimeZone(
  value: string | number | Date,
  timeZone: string,
  locale = 'es-AR',
): string {
  const date = toValidDate(value);
  if (!date) return '--:--';
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: resolveValidTimeZone(timeZone),
  }).format(date);
}
