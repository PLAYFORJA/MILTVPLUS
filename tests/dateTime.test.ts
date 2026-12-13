import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDateTimeInTimeZone, formatTimeInTimeZone } from '../src/utils/dateTime.ts';

const instant = '2026-12-13T12:00:00.000Z';

test('formats the same instant in the selected timezone', () => {
  assert.equal(formatTimeInTimeZone(instant, 'UTC', 'en-GB'), '12:00');
  assert.equal(formatTimeInTimeZone(instant, 'America/Argentina/Buenos_Aires', 'en-GB'), '09:00');
});

test('formats device activity with both date and local time', () => {
  const formatted = formatDateTimeInTimeZone(instant, 'America/Argentina/Buenos_Aires', 'en-GB');
  assert.match(formatted, /13\/12\/2026/);
  assert.match(formatted, /09:00/);
});

test('falls back to the app default timezone when a saved timezone is invalid', () => {
  assert.equal(
    formatTimeInTimeZone(instant, 'Not/A_Timezone', 'en-GB'),
    formatTimeInTimeZone(instant, 'America/Argentina/Buenos_Aires', 'en-GB'),
  );
});

test('returns safe labels for invalid timestamps', () => {
  assert.equal(formatDateTimeInTimeZone('not-a-date', 'UTC'), 'Fecha no disponible');
  assert.equal(formatTimeInTimeZone('not-a-date', 'UTC'), '--:--');
});
