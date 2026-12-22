import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/build-windows.yml', import.meta.url), 'utf8');
const lines = workflow.split(/\r?\n/);

test('Windows workflow has one runtime job and one tag-only release job', () => {
  assert.equal(lines.filter((line) => line === '  validate-windows-runtime:').length, 1);
  assert.equal(lines.filter((line) => line === '  publish-windows-release:').length, 1);
  assert.ok(workflow.includes("if: startsWith(github.ref, 'refs/tags/v')"));
  assert.ok(workflow.includes('cancel-in-progress: false'));
});

test('Windows validation has unique diagnostics, upgrade smoke and validated installer upload', () => {
  for (const step of [
    'Collect Windows build diagnostics',
    'Upload Windows build diagnostics',
    'Upload validated Windows x64 installer',
    'Verify installer files and smoke-test packaged local API',
    'Build previous-version installer for upgrade validation',
  ]) {
    assert.equal(lines.filter((line) => line === '      - name: ' + step).length, 1, 'Expected exactly one step: ' + step);
  }
  assert.ok(!workflow.includes('Preserve unvalidated Windows installer'));
  assert.ok(!lines.some((line) => line.trim().startsWith(') {')), 'Orphan PowerShell code must not appear in YAML.');
  assert.ok(!workflow.includes('MILTVPLUS-Windows-UNVALIDATED-installer'));
});
