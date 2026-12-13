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
      profiles: [{ id: 'main', name: 'Invitado', email: '', isKids: false }],
      activeProfileId: 'main',
    },
    privacy: {
      dataAnalyticsEnabled: false,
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
      timezone: 'America/Argentina/Cordoba',
    },
  },
});

test('parseSettingsBackup accepts valid settings and returns only restorable fields', () => {
  const parsed = parseSettingsBackup(validBackup());
  assert.equal(parsed.account.username, 'Invitado');
  assert.equal(parsed.controls.timezone, 'America/Argentina/Cordoba');
  assert.equal('signedIn' in parsed.account, false);
  assert.equal('email' in parsed.account, false);
  assert.equal('twoFactorEnabled' in parsed.privacy, false);
  assert.equal('parentalLockEnabled' in parsed.privacy, false);
});

test('parseSettingsBackup rejects incompatible product and schema', () => {
  const backup = validBackup();
  backup.product = 'OTHER_APP';
  assert.throws(() => parseSettingsBackup(backup), /compatible/);
});

test('parseSettingsBackup rejects duplicate profiles and missing active profile', () => {
  const duplicate = validBackup();
  duplicate.settings.account.profiles.push({ id: 'main', name: 'Duplicado', email: '', isKids: false });
  assert.throws(() => parseSettingsBackup(duplicate), /duplicados/);

  const missingActive = validBackup();
  missingActive.settings.account.activeProfileId = 'missing';
  assert.throws(() => parseSettingsBackup(missingActive), /perfil activo/);
});

test('parseSettingsBackup rejects invalid country, timezone, theme and non-boolean flags', () => {
  const badCountry = validBackup();
  badCountry.settings.controls.country = 'No es un país';
  assert.throws(() => parseSettingsBackup(badCountry), /país/);

  const badTimezone = validBackup();
  badTimezone.settings.controls.timezone = 'Mars/Olympus';
  assert.throws(() => parseSettingsBackup(badTimezone), /zona horaria/);

  const badTheme = validBackup();
  badTheme.settings.appearance.theme = 'rainbow';
  assert.throws(() => parseSettingsBackup(badTheme), /visual/);

  const badFlag = validBackup();
  badFlag.settings.privacy.cookiesAccepted = 'yes';
  assert.throws(() => parseSettingsBackup(badFlag), /cookies/);
});

test('parseSettingsBackup accepts the all-countries catalogue scope', () => {
  const backup = validBackup();
  backup.settings.controls.country = 'Todos los países';
  assert.equal(parseSettingsBackup(backup).controls.country, 'Todos los países');
});

test('parseSettingsBackup rejects more than 20 profiles and malformed dates', () => {
  const tooMany = validBackup();
  tooMany.settings.account.profiles = Array.from({ length: 21 }, (_, index) => ({
    id: String(index), name: `Perfil ${index}`, email: '', isKids: false,
  }));
  tooMany.settings.account.activeProfileId = '0';
  assert.throws(() => parseSettingsBackup(tooMany), /entre 1 y 20/);

  const badDate = validBackup();
  badDate.exportedAt = 'not-a-date';
  assert.throws(() => parseSettingsBackup(badDate), /compatible/);
});

test('parseSettingsBackup accepts complete version 2 backups with playback and notification preferences', () => {
  const backup = validBackup();
  backup.schemaVersion = 2;
  backup.settings.playback = {
    playbackQuality: '720p',
    subtitlesEnabled: false,
    audioLanguage: 'English',
    subtitleLanguage: 'en',
    playbackSpeed: 1.5,
  };
  backup.settings.notifications = {
    newReleases: false,
    newMovies: true,
    newSeries: false,
    reminders: true,
    appUpdates: true,
    accountActivity: false,
  };
  const parsed = parseSettingsBackup(backup);
  assert.equal(parsed.playback?.playbackQuality, '720p');
  assert.equal(parsed.playback?.playbackSpeed, 1.5);
  assert.equal(parsed.notifications?.newReleases, false);
  assert.equal(parsed.notifications?.appUpdates, true);
});

test('parseSettingsBackup keeps legacy version 1 backups compatible without overwriting new preference groups', () => {
  const parsed = parseSettingsBackup(validBackup());
  assert.equal(parsed.playback, undefined);
  assert.equal(parsed.notifications, undefined);
});

test('parseSettingsBackup rejects invalid playback and notification preference values', () => {
  const badSpeed = validBackup();
  badSpeed.schemaVersion = 2;
  badSpeed.settings.playback = {
    playbackQuality: 'auto',
    subtitlesEnabled: true,
    audioLanguage: 'Español',
    subtitleLanguage: 'original',
    playbackSpeed: 3,
  };
  badSpeed.settings.notifications = {
    newReleases: true, newMovies: true, newSeries: true,
    reminders: true, appUpdates: false, accountActivity: true,
  };
  assert.throws(() => parseSettingsBackup(badSpeed), /velocidad/);

  const badNotification = validBackup();
  badNotification.schemaVersion = 2;
  badNotification.settings.playback = {
    playbackQuality: 'auto',
    subtitlesEnabled: true,
    audioLanguage: 'Español',
    subtitleLanguage: 'original',
    playbackSpeed: 1,
  };
  badNotification.settings.notifications = {
    newReleases: true, newMovies: 'yes', newSeries: true,
    reminders: true, appUpdates: false, accountActivity: true,
  };
  assert.throws(() => parseSettingsBackup(badNotification), /películas nuevas/);
});
