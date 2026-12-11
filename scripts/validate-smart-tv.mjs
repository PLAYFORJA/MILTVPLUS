import { existsSync, readFileSync, statSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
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

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function assertValidZipArchive(zipPath, requiredEntries) {
  required(zipPath);
  const archive = readFileSync(zipPath);
  const minEocdOffset = Math.max(0, archive.length - 22 - 0xffff);
  let eocdOffset = -1;
  for (let offset = archive.length - 22; offset >= minEocdOffset; offset -= 1) {
    if (
      archive.readUInt32LE(offset) === 0x06054b50 &&
      offset + 22 + archive.readUInt16LE(offset + 20) === archive.length
    ) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Missing ZIP end-of-central-directory record: ' + path.relative(root, zipPath));

  const diskNumber = archive.readUInt16LE(eocdOffset + 4);
  const centralDisk = archive.readUInt16LE(eocdOffset + 6);
  const entriesOnDisk = archive.readUInt16LE(eocdOffset + 8);
  const totalEntries = archive.readUInt16LE(eocdOffset + 10);
  const centralSize = archive.readUInt32LE(eocdOffset + 12);
  const centralOffset = archive.readUInt32LE(eocdOffset + 16);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== totalEntries) {
    throw new Error('Multi-disk ZIP archives are not supported: ' + path.relative(root, zipPath));
  }
  if (totalEntries === 0 || centralOffset + centralSize !== eocdOffset) {
    throw new Error('Invalid ZIP central directory bounds: ' + path.relative(root, zipPath));
  }

  const entries = new Set();
  let cursor = centralOffset;
  for (let index = 0; index < totalEntries; index += 1) {
    if (cursor + 46 > eocdOffset || archive.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error('Invalid ZIP central directory entry ' + index + ': ' + path.relative(root, zipPath));
    }
    const flags = archive.readUInt16LE(cursor + 8);
    const method = archive.readUInt16LE(cursor + 10);
    const expectedCrc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localHeaderOffset = archive.readUInt32LE(cursor + 42);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > centralOffset + centralSize) {
      throw new Error('Truncated ZIP directory entry ' + index + ': ' + path.relative(root, zipPath));
    }
    if ((flags & 0x0001) !== 0 || (flags & 0x0008) !== 0 || ![0, 8].includes(method)) {
      throw new Error('Unsupported ZIP flags or compression method in ' + path.relative(root, zipPath));
    }

    const name = archive.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    const normalizedName = name.replace(/\\/g, '/');
    if (!name || normalizedName.startsWith('/') || normalizedName.split('/').includes('..')) {
      throw new Error('Unsafe ZIP entry path in ' + path.relative(root, zipPath) + ': ' + name);
    }

    if (
      localHeaderOffset + 30 > centralOffset ||
      archive.readUInt32LE(localHeaderOffset) !== 0x04034b50
    ) {
      throw new Error('Invalid local ZIP header for ' + name);
    }
    const localNameLength = archive.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = archive.readUInt16LE(localHeaderOffset + 28);
    const dataOffset = localHeaderOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataOffset + compressedSize;
    if (dataEnd > centralOffset || dataEnd < dataOffset) {
      throw new Error('ZIP payload exceeds archive bounds for ' + name);
    }
    const payload = archive.subarray(dataOffset, dataEnd);
    const uncompressed = method === 8 ? inflateRawSync(payload) : payload;
    if (uncompressed.length !== uncompressedSize || crc32(uncompressed) !== expectedCrc) {
      throw new Error('ZIP payload size or CRC mismatch for ' + name);
    }
    entries.add(normalizedName);
    cursor = recordEnd;
  }

  if (cursor !== centralOffset + centralSize) {
    throw new Error('ZIP central directory size mismatch: ' + path.relative(root, zipPath));
  }
  for (const entry of requiredEntries) {
    if (!entries.has(entry)) throw new Error('ZIP archive is missing ' + entry + ': ' + path.relative(root, zipPath));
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
assertValidZipArchive(
  path.join(root, 'tv', 'build', `MILTVPLUS-TizenTV-${version}.zip`),
  ['index.html', 'config.xml', 'icon.png', 'tv-remote.js']
);
assertValidZipArchive(
  path.join(root, 'tv', 'build', `MILTVPLUS-webOSTV-${version}.zip`),
  ['index.html', 'appinfo.json', 'icon.png', 'largeicon.png', 'tv-remote.js']
);

console.log('Smart TV staging validation passed: Tizen and webOS manifests, relative entry points, icons, remote support, and ZIP archives.');
