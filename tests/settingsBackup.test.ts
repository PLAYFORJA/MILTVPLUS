import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSettingsBackup } from '../src/utils/settingsBackup.ts';

const validBackup = () => ({
  product: 'MILTVPLUS',
  schemaVersion: 1,
  exportedAt: '2026-12-11T20:00:00.000Z',
  settings: {
    account: {
      username: 'Invitado',
      email: '',
      profiles: [{ id: 'main', name: 'Invitado', email: '', isKids: false }],
      activeProfileId: 'main',
    },
    privacy: {
      twoFactorEnabled: false,
      dataAnalyticsEnabled: false,
      parentalLockEnabled: true,
      cookiesAccepted: false,
    },
    appearance: {
      theme: 'azul-neon',
      screenMode: 'dark',
      fontSize: 'normal',
      visualEffects: true,
    },
    controls: {
      remoteNavigationHints: true,
      autoPlayOnSelect: true,
      language: 'Español',
      country: 'Argentina',
      timezone: 'America/Argentina/Buenos_Aires',
    },
  },
});

test('parseSettingsBackup accepts a valid export and returns only restorable settings', () => {
  const parsed = parseSettingsBackup(validBackup());
  assert.equal(parsed.account.activeProfileId, 'main');
  assert.equal(parsed.controls.country, 'Argentina');
  assert.equal('signedIn' in parsed.account, false);
  assert.equal('authUserId' in parsed.account, false);
});

test('parseSettingsBackup rejects an incompatible product or schema', () => {
  const backup = validBackup();
  backup.product = 'OTHER_APP';
  assert.throws(() => parseSettingsBackup(backup), /compatible/);
});

test('parseSettingsBackup rejects duplicate profiles and a missing active profile', () => {
  const duplicate = validBackup();
  duplicate.settings.account.profiles.push({ id: 'main', name: 'Duplicado', email: '' });
  assert.throws(() => parseSettingsBackup(duplicate), /duplicados/);

  const missingActive = validBackup();
  missingActive.settings.account.activeProfileId = 'missing';
  assert.throws(() => parseSettingsBackup(missingActive), /perfil activo/);
});

test('parseSettingsBackup rejects invalid country, timezone, theme, and non-boolean flags', () => {
  const badCountry = validBackup();
  badCountry.settings.controls.country = 'Atlantis';
  assert.throws(() => parseSettingsBackup(badCountry), /país/);

  const badTimezone = validBackup();
  badTimezone.settings.controls.timezone = 'Mars/Olympus';
  assert.throws(() => parseSettingsBackup(badTimezone), /zona horaria/);

  const badTheme = validBackup();
  badTheme.settings.appearance.theme = 'injected-theme';
  assert.throws(() => parseSettingsBackup(badTheme), /configuración visual/);

  const badFlag = validBackup();
  badFlag.settings.privacy.cookiesAccepted = 'yes';
  assert.throws(() => parseSettingsBackup(badFlag), /cookies/);
});

test('parseSettingsBackup rejects malformed timestamps and excessive profile counts', () => {
  const badDate = validBackup();
  badDate.exportedAt = 'not-a-date';
  assert.throws(() => parseSettingsBackup(badDate), /compatible/);

  const tooManyProfiles = validBackup();
  tooManyProfiles.settings.account.profiles = Array.from({ length: 21 }, (_, index) => ({
    id: `profile-${index}`, name: `Perfil ${index}`, email: '',
  }));
  assert.throws(() => parseSettingsBackup(tooManyProfiles), /entre 1 y 20/);
});

test('parseSettingsBackup accepts every timezone assigned by the country selector', () => {
  const supportedTimezones = [
    'America/Argentina/Buenos_Aires',
    'America/Sao_Paulo',
    'America/Santiago',
    'America/Montevideo',
    'America/Mexico_City',
    'Europe/Madrid',
    'America/Bogota',
    'America/Lima',
    'America/New_York',
  ];

  for (const timezone of supportedTimezones) {
    const backup = validBackup();
    backup.settings.controls.timezone = timezone;
    assert.equal(parseSettingsBackup(backup).controls.timezone, timezone);
  }
});

test('parseSettingsBackup accepts the all-countries catalogue scope', () => {
  const backup = validBackup();
  backup.settings.controls.country = 'Todos los países';
  assert.equal(parseSettingsBackup(backup).controls.country, 'Todos los países');
});
