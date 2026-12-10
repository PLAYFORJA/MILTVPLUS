import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { transformHtmlForSmartTv, writeDirectoryZip } from '../scripts/package-smart-tv.mjs';

test('transformHtmlForSmartTv converts root-relative paths to ./ and strips PWA SW tags', () => {
  const input = `<!doctype html>
<html>
  <head>
    <link rel="icon" href="/icon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>
    <script type="module" crossorigin src="/assets/index-123.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-123.css">
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

  const output = transformHtmlForSmartTv(input);
  assert.equal(output.includes('href="./icon.svg"'), true);
  assert.equal(output.includes('src="./assets/index-123.js"'), true);
  assert.equal(output.includes('href="./assets/index-123.css"'), true);
  assert.equal(output.includes('<script src="./tv-remote.js"></script>'), true);
  assert.equal(output.includes('registerSW.js'), false);
  assert.equal(output.includes('manifest.webmanifest'), false);
  assert.equal(/(src|href)=["']\/(?!\/)/i.test(output), false);
});

test('writeDirectoryZip generates a valid ZIP archive without external zip binary', () => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), 'miltvplus-zip-'));
  try {
    const srcDir = path.join(tempRoot, 'bundle');
    mkdirSync(path.join(srcDir, 'assets'), { recursive: true });
    writeFileSync(path.join(srcDir, 'index.html'), '<html><body>MILTVPLUS</body></html>');
    writeFileSync(path.join(srcDir, 'assets', 'app.js'), 'console.log("tv");');
    const outZip = path.join(tempRoot, 'bundle.zip');
    writeDirectoryZip(srcDir, outZip);
    const buf = readFileSync(outZip);
    assert.ok(buf.length > 50);
    // ZIP local header PK\x03\x04
    assert.equal(buf[0], 0x50);
    assert.equal(buf[1], 0x4b);
    assert.equal(buf[2], 0x03);
    assert.equal(buf[3], 0x04);
    assert.ok(buf.includes(Buffer.from('index.html')));
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});
