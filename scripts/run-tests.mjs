import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsRoot = path.join(root, 'tests');
const pausedTest = 'smartTvPackaging.test.ts';

function collectTests(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTests(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.test.ts') && entry.name !== pausedTest) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

const testFiles = collectTests(testsRoot);
if (testFiles.length === 0) {
  throw new Error('No active test files were found.');
}

console.log(`Running ${testFiles.length} active test files; ${pausedTest} remains paused with Samsung Tizen and LG webOS.`);
const result = spawnSync(
  process.execPath,
  ['--import', 'tsx', '--test', ...testFiles],
  { cwd: root, stdio: 'inherit' },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
