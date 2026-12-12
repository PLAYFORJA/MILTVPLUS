import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const build = path.join(root, 'tv', 'build');
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(baseDir, currentDir = baseDir) {
  const entries = [];
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      entries.push(...collectFiles(baseDir, fullPath));
    } else if (entry.isFile()) {
      entries.push({
        fullPath,
        relativePath: path.relative(baseDir, fullPath).split(path.sep).join('/'),
      });
    }
  }
  return entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

export function writeDirectoryZip(sourceDir, outZipPath) {
  const files = collectFiles(sourceDir);
  const fd = openSync(outZipPath, 'w');
  const centralRecords = [];
  let offset = 0;

  try {
    for (const file of files) {
      const raw = readFileSync(file.fullPath);
      const compressed = deflateRawSync(raw);
      const useDeflate = compressed.length < raw.length;
      const payload = useDeflate ? compressed : raw;
      const method = useDeflate ? 8 : 0;
      const checksum = crc32(raw);
      const { dosTime, dosDate } = toDosTimeDate(statSync(file.fullPath).mtime);
      const nameBytes = Buffer.from(file.relativePath, 'utf8');

      const localHeader = Buffer.alloc(30 + nameBytes.length);
      localHeader.writeUInt32LE(0x04034b50, 0);
      localHeader.writeUInt16LE(20, 4);
      localHeader.writeUInt16LE(0x0800, 6);
      localHeader.writeUInt16LE(method, 8);
      localHeader.writeUInt16LE(dosTime, 10);
      localHeader.writeUInt16LE(dosDate, 12);
      localHeader.writeUInt32LE(checksum, 14);
      localHeader.writeUInt32LE(payload.length, 18);
      localHeader.writeUInt32LE(raw.length, 22);
      localHeader.writeUInt16LE(nameBytes.length, 26);
      localHeader.writeUInt16LE(0, 28);
      nameBytes.copy(localHeader, 30);

      writeSync(fd, localHeader);
      writeSync(fd, payload);

      const centralHeader = Buffer.alloc(46 + nameBytes.length);
      centralHeader.writeUInt32LE(0x02014b50, 0);
      centralHeader.writeUInt16LE(20, 4);
      centralHeader.writeUInt16LE(20, 6);
      centralHeader.writeUInt16LE(0x0800, 8);
      centralHeader.writeUInt16LE(method, 10);
      centralHeader.writeUInt16LE(dosTime, 12);
      centralHeader.writeUInt16LE(dosDate, 14);
      centralHeader.writeUInt32LE(checksum, 16);
      centralHeader.writeUInt32LE(payload.length, 20);
      centralHeader.writeUInt32LE(raw.length, 24);
      centralHeader.writeUInt16LE(nameBytes.length, 28);
      centralHeader.writeUInt16LE(0, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      centralHeader.writeUInt32LE(0, 38);
      centralHeader.writeUInt32LE(offset, 42);
      nameBytes.copy(centralHeader, 46);

      centralRecords.push(centralHeader);
      offset += localHeader.length + payload.length;
    }

    const centralDirSize = centralRecords.reduce((sum, buf) => sum + buf.length, 0);
    for (const record of centralRecords) {
      writeSync(fd, record);
    }

    const endRecord = Buffer.alloc(22);
    endRecord.writeUInt32LE(0x06054b50, 0);
    endRecord.writeUInt16LE(0, 4);
    endRecord.writeUInt16LE(0, 6);
    endRecord.writeUInt16LE(centralRecords.length, 8);
    endRecord.writeUInt16LE(centralRecords.length, 10);
    endRecord.writeUInt32LE(centralDirSize, 12);
    endRecord.writeUInt32LE(offset, 16);
    endRecord.writeUInt16LE(0, 20);
    writeSync(fd, endRecord);
  } finally {
    closeSync(fd);
  }
}

export function transformHtmlForSmartTv(html) {
  let updated = html
    // Remove PWA manifest & Service Worker loader not supported on file:// TV WebViews
    .replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '')
    .replace(/<script[^>]+vite-plugin-pwa:register-sw[^>]*><\/script>\s*/gi, '')
    .replace(/<script[^>]+src=["']\/?registerSW\.js["'][^>]*><\/script>\s*/gi, '')
    // Rewrite root-relative asset paths (/assets/..., /icon.svg, etc.) to relative ./ paths
    .replace(/(src|href)=(["'])\/(?!\/)/gi, '$1=$2./');

  if (!updated.includes('tv-remote.js')) {
    updated = updated.replace('</body>', '  <script src="./tv-remote.js"></script>\n</body>');
  }
  return updated;
}

function pruneServiceWorkerArtifacts(appDir) {
  for (const name of readdirSync(appDir)) {
    if (
      name === 'sw.js' ||
      name === 'registerSW.js' ||
      name === 'manifest.webmanifest' ||
      /^workbox-.*\.js$/i.test(name)
    ) {
      rmSync(path.join(appDir, name), { force: true });
    }
  }
}

export function packageSmartTvBundles() {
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
    pruneServiceWorkerArtifacts(appDir);
    const indexPath = path.join(appDir, 'index.html');
    const html = readFileSync(indexPath, 'utf8');
    writeFileSync(indexPath, transformHtmlForSmartTv(html));
  }

  const tizenZip = path.join(build, `MILTVPLUS-TizenTV-${version}.zip`);
  const webosZip = path.join(build, `MILTVPLUS-webOSTV-${version}.zip`);
  writeDirectoryZip(tizenDir, tizenZip);
  writeDirectoryZip(webosDir, webosZip);

  return {
    version,
    tizen: { directory: 'tv/build/tizen', archive: path.relative(root, tizenZip) },
    webos: { directory: 'tv/build/webos', archive: path.relative(root, webosZip) },
    signed: false,
    physicalDeviceTested: false,
  };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  console.log(JSON.stringify(packageSmartTvBundles(), null, 2));
}
