import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const publicDir = path.resolve('public');
const generatedRootFiles = ['index.html', 'sw.js', 'registerSW.js', 'manifest.webmanifest'];

try {
  const rootFiles = await readdir(publicDir);
  for (const file of rootFiles) {
    if (generatedRootFiles.includes(file) || /^workbox-.*\.js$/.test(file)) {
      await rm(path.join(publicDir, file), { force: true });
    }
  }

  const assetsDir = path.join(publicDir, 'assets');
  const assetFiles = await readdir(assetsDir);
  for (const file of assetFiles) {
    if (/^index-.*\.(?:js|css)$/.test(file)) {
      await rm(path.join(assetsDir, file), { force: true });
    }
  }
} catch (error) {
  if (error && typeof error === 'object' && 'code' in error && error.code !== 'ENOENT') {
    throw error;
  }
}
