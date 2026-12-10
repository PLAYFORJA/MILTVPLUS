import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const publicDir = path.resolve('public');
const generatedRootFiles = ['index.html', 'sw.js', 'registerSW.js', 'manifest.webmanifest'];

for (const file of generatedRootFiles) {
  await rm(path.join(publicDir, file), { force: true });
}

try {
  const assetsDir = path.join(publicDir, 'assets');
  const files = await readdir(assetsDir);
  for (const file of files) {
    if (/^index-.*\\.(?:js|css)$/.test(file) || /^workbox-.*\\.js$/.test(file)) {
      await rm(path.join(assetsDir, file), { force: true });
    }
  }
} catch (error) {
  if (error && typeof error === 'object' && 'code' in error && error.code !== 'ENOENT') {
    throw error;
  }
}
