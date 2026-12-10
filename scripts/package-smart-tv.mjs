import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const build = path.join(root, 'tv', 'build');
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;

if (!existsSync(path.join(dist, 'index.html'))) {
  throw new Error('No existe dist/index.html. Ejecutá npm run build antes de empaquetar Smart TV.');
}

rmSync(build, { recursive: true, force: true });
const tizenDir = path.join(build, 'tizen');
const webosDir = path.join(build, 'webos');
mkdirSync(tizenDir, { recursive: true });
mkdirSync(webosDir, { recursive: true });

cpSync(dist, tizenDir, { recursive: true });
cpSync(dist, webosDir, { recursive: true });
cpSync(path.join(root, 'tv', 'tizen', 'config.xml'), path.join(tizenDir, 'config.xml'));
cpSync(path.join(root, 'tv', 'webos', 'appinfo.json'), path.join(webosDir, 'appinfo.json'));
cpSync(path.join(root, 'public', 'pwa-192x192.png'), path.join(tizenDir, 'icon.png'));
cpSync(path.join(root, 'public', 'pwa-192x192.png'), path.join(webosDir, 'icon.png'));
cpSync(path.join(root, 'public', 'pwa-512x512.png'), path.join(webosDir, 'largeicon.png'));
cpSync(path.join(root, 'public', 'tv-remote.js'), path.join(tizenDir, 'tv-remote.js'));
cpSync(path.join(root, 'public', 'tv-remote.js'), path.join(webosDir, 'tv-remote.js'));

for (const appDir of [tizenDir, webosDir]) {
  const indexPath = path.join(appDir, 'index.html');
  let html = readFileSync(indexPath, 'utf8');
  if (!html.includes('tv-remote.js')) {
    html = html.replace('</body>', '  <script src="./tv-remote.js"></script>\n</body>');
  }
  writeFileSync(indexPath, html);
}

const tizenZip = path.join(build, `MILTVPLUS-TizenTV-${version}.zip`);
const webosZip = path.join(build, `MILTVPLUS-webOSTV-${version}.zip`);
execFileSync('zip', ['-qr', tizenZip, '.'], { cwd: tizenDir, stdio: 'inherit' });
execFileSync('zip', ['-qr', webosZip, '.'], { cwd: webosDir, stdio: 'inherit' });

console.log(JSON.stringify({
  version,
  tizen: { directory: 'tv/build/tizen', archive: path.relative(root, tizenZip) },
  webos: { directory: 'tv/build/webos', archive: path.relative(root, webosZip) },
  signed: false,
  physicalDeviceTested: false,
}, null, 2));
