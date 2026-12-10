import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

const distDir = path.resolve('dist');
const publicDir = path.resolve('public');
await mkdir(publicDir, { recursive: true });
await cp(distDir, publicDir, { recursive: true, force: true });
