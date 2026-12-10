import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tizen = path.join(root, 'tv', 'build', 'tizen');
const webos = path.join(root, 'tv', 'build', 'webos');
const required = (file) => {
  if (!existsSync(file) || !statSync(file).isFile() || statSync(file).size === 0) {
    throw new Error(`Missing or empty Smart TV package file: ${path.relative(root, file)}`);
  }
};

const tizenConfigPath = path.join(tizen, 'config.xml');
const tizenConfig = readFileSync(tizenConfigPath, 'utf8');
for (const [label, pattern] of [
  ['Tizen widget root', /<widget\\b/],
  ['Tizen TV profile', /<tizen:profile\\s+name="tv"/],
  ['Tizen application ID', /<tizen:application\\s+id="pfjtvplus2\\.MILTVPLUS"/],
  ['Tizen entry point', /<content\\s+src="index\\.html"/],
  ['Tizen remote input privilege', /tvinputdevice/],
  ['Tizen internet privilege', /privilege\\s+name="http:\\/\\/tizen\\.org\\/privilege\\/internet"/],
]) {
  if (!pattern.test(tizenConfig)) throw new Error(`Invalid Tizen manifest: ${label}`);
}
required(path.join(tizen, 'index.html'));
required(path.join(tizen, 'icon.png'));
required(path.join(tizen, 'tv-remote.js'));
if (!readFileSync(path.join(tizen, 'index.html'), 'utf8').includes('tv-remote.js')) {
  throw new Error('Tizen entry point does not load remote-control support.');
}

const webosInfo = JSON.parse(readFileSync(path.join(webos, 'appinfo.json'), 'utf8'));
if (webosInfo.id !== 'com.playforja.app.miltvplus' || webosInfo.type !== 'web' || webosInfo.main !== 'index.html') {
  throw new Error('Invalid webOS application metadata.');
}
required(path.join(webos, webosInfo.main));
required(path.join(webos, webosInfo.icon));
required(path.join(webos, webosInfo.largeIcon));
required(path.join(webos, 'tv-remote.js'));
if (!readFileSync(path.join(webos, 'index.html'), 'utf8').includes('tv-remote.js')) {
  throw new Error('webOS entry point does not load remote-control support.');
}

execFileSync(process.execPath, ['--check', path.join(tizen, 'tv-remote.js')], { stdio: 'inherit' });
execFileSync(process.execPath, ['--check', path.join(webos, 'tv-remote.js')], { stdio: 'inherit' });
required(path.join(root, 'tv', 'build', `MILTVPLUS-TizenTV-${JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version}.zip`));
required(path.join(root, 'tv', 'build', `MILTVPLUS-webOSTV-${JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version}.zip`));

console.log('Smart TV staging validation passed: Tizen and webOS manifests, entry points, icons, remote support, and archives.');
