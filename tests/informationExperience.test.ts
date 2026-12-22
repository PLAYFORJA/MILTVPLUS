import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const info = readFileSync(new URL('../src/components/InformationView.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const sidebar = readFileSync(new URL('../src/components/Sidebar.tsx', import.meta.url), 'utf8');
const types = readFileSync(new URL('../src/types/tv.ts', import.meta.url), 'utf8');
const privateZone = readFileSync(new URL('../src/components/ZonaPrivadaView.tsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/styles/miltvplus-tv-design.css', import.meta.url), 'utf8');

test('Information screen exposes About, News, Help and a real project contact destination', () => {
  for (const token of ['Acerca de', 'Novedades', 'Ayuda', 'Contacto', 'onOpenAbout', 'onOpenUpdates', 'Centro de ayuda']) {
    assert.ok(info.includes(token), 'Missing Information screen option: ' + token);
  }
  assert.ok(info.includes('https://github.com/PLAYFORJA/MILTVPLUS/issues/new'), 'Contact must open the real project issue form.');
  assert.ok(info.includes('<section className="information-v6"'), 'Information must be a section inside the application main viewport.');
  assert.ok(!info.includes('<main'), 'Information must not create a nested main landmark.');
  assert.ok(info.includes('ArrowLeft'), 'The Help panel must provide a working return action.');
});

test('Information is a real navigable application tab and opens the existing About and Updates views', () => {
  assert.ok(types.includes("| 'informacion'"), 'NavTab must include Information.');
  assert.ok(sidebar.includes("id: 'informacion'"), 'The main sidebar must expose Information.');
  assert.ok(app.includes("activeTab === 'informacion'"), 'App must render the Information screen.');
  assert.ok(app.includes("setSettingsSubView('acerca')"), 'About card must open the existing About view.');
  assert.ok(app.includes("setSettingsSubView('actualizaciones')"), 'News card must open the existing Updates view.');
});

test('the private zone remains isolated and its new visual shell keeps the parental gate', () => {
  assert.ok(privateZone.includes('private-zone-v6'), 'The adult section must use its dedicated visual shell.');
  assert.ok(privateZone.includes('PIN Verificado'), 'The adult section must retain its PIN gate status.');
  assert.ok(styles.includes('.private-zone-v6 .private-zone__hero'), 'The adult visual treatment must be scoped.');
});

test('radio hero content is layered above its decorative artwork without moving the glow layer', () => {
  assert.ok(styles.includes('.radio-v6-hero > .relative'), 'The actual radio content wrapper must be layered above the artwork.');
  assert.ok(!styles.includes('.radio-v6-hero .radio-v6-hero-art + div'), 'The decorative glow element must not be repositioned as content.');
  assert.ok(styles.includes('.information-v6-hero') && styles.includes('.information-v6-card'), 'Information page styling must be present.');
});
