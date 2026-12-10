import { existsSync, openSync, readFileSync, readSync, closeSync, statSync } from 'node:fs';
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

function assertValidZipHeader(zipPath) {
  required(zipPath);
  const fd = openSync(zipPath, 'r');
  try {
    const header = Buffer.alloc(4);
    readSync(fd, header, 0, 4, 0);
    if (header[0] !== 0x50 || header[1] !== 0x4b || header[2] !== 0x03 || header[3] !== 0x04) {
      throw new Error(`Invalid ZIP signature in ${path.relative(root, zipPath)}`);
    }
  } finally {
    closeSync(fd);
  }
}

function assertRelativeSmartTvHtml(htmlPath, label) {
  const html = readFileSync(htmlPath, 'utf8');
  if (!html.includes('tv-remote.js')) {
    throw new Error(`${label} entry point does not load remote-control support.`);
  }
  if (/(src|href)=["']\/(?!\/)/i.test(html)) {
    throw new Error(`${label} index.html still contains root-relative asset paths unsupported on file:// Smart TV origins.`);
  }
  if (/registerSW\.js|manifest\.webmanifest/i.test(html)) {
    throw new Error(`${label} index.html still references browser PWA Service Worker/manifest artifacts.`);
  }
}

const tizenConfigPath = path.join(tizen, 'config.xml');
const tizenConfig = readFileSync(tizenConfigPath, 'utf8');
for (const [label, fragment] of [
  ['Tizen widget root', '<widget'],
  ['Tizen TV profile', '<tizen:profile name="tv"'],
  ['Tizen application ID', '<tizen:application id="pfjtvplus2.MILTVPLUS"'],
  ['Tizen entry point', '<content src="index.html"'],
  ['Tizen remote input privilege', 'http://tizen.org/privilege/tv.inputdevice'],
  ['Tizen internet privilege', 'http://tizen.org/privilege/internet'],
]) {
  if (!tizenConfig.includes(fragment)) throw new Error(`Invalid Tizen manifest: ${label}`);
}
required(path.join(tizen, 'index.html'));
required(path.join(tizen, 'icon.png'));
required(path.join(tizen, 'tv-remote.js'));
assertRelativeSmartTvHtml(path.join(tizen, 'index.html'), 'Tizen');

const webosInfo = JSON.parse(readFileSync(path.join(webos, 'appinfo.json'), 'utf8'));
if (webosInfo.id !== 'com.playforja.app.miltvplus' || webosInfo.type !== 'web' || webosInfo.main !== 'index.html') {
  throw new Error('Invalid webOS application metadata.');
}
required(path.join(webos, webosInfo.main));
required(path.join(webos, webosInfo.icon));
required(path.join(webos, webosInfo.largeIcon));
required(path.join(webos, 'tv-remote.js'));
assertRelativeSmartTvHtml(path.join(webos, 'index.html'), 'webOS');

execFileSync(process.execPath, ['--check', path.join(tizen, 'tv-remote.js')], { stdio: 'inherit' });
execFileSync(process.execPath, ['--check', path.join(webos, 'tv-remote.js')], { stdio: 'inherit' });
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
assertValidZipHeader(path.join(root, 'tv', 'build', `MILTVPLUS-TizenTV-${version}.zip`));
assertValidZipHeader(path.join(root, 'tv', 'build', `MILTVPLUS-webOSTV-${version}.zip`));

console.log('Smart TV staging validation passed: Tizen and webOS manifests, relative entry points, icons, remote support, and ZIP archives.');
