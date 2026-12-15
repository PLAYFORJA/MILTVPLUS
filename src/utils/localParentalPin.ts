const STORAGE_KEY = 'miltvplus.parental-pin.v1';
const ITERATIONS = 150_000;

interface PinRecord {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function readRecord(): PinRecord | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PinRecord>;
    if (parsed.version !== 1 || typeof parsed.salt !== 'string' || typeof parsed.hash !== 'string' || typeof parsed.iterations !== 'number') return null;
    return parsed as PinRecord;
  } catch {
    return null;
  }
}

async function derivePinHash(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  if (!globalThis.crypto?.subtle) throw new Error('Este dispositivo no ofrece almacenamiento criptográfico seguro para el PIN.');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const saltBuffer = new Uint8Array(salt).buffer as ArrayBuffer;
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBuffer, iterations }, material, 256);
  return new Uint8Array(bits);
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

export async function hasLocalParentalPin(): Promise<{ configured: boolean; error?: string }> {
  try {
    return { configured: Boolean(readRecord()) };
  } catch {
    return { configured: false, error: 'No se pudo leer la protección local del dispositivo.' };
  }
}

export async function setLocalParentalPin(pin: string, currentPin = ''): Promise<{ error?: string }> {
  if (!/^\d{4}$/.test(pin)) return { error: 'El PIN debe tener exactamente cuatro dígitos.' };
  try {
    const existing = readRecord();
    if (existing) {
      if (!/^\d{4}$/.test(currentPin)) return { error: 'Ingresá el PIN actual para cambiarlo.' };
      const currentHash = await derivePinHash(currentPin, fromBase64(existing.salt), existing.iterations);
      if (!equalBytes(currentHash, fromBase64(existing.hash))) return { error: 'El PIN actual es incorrecto.' };
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePinHash(pin, salt, ITERATIONS);
    const record: PinRecord = { version: 1, salt: toBase64(salt), hash: toBase64(hash), iterations: ITERATIONS };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo guardar el PIN de este dispositivo.' };
  }
}

export async function verifyLocalParentalPin(pin: string): Promise<{ valid: boolean; error?: string }> {
  if (!/^\d{4}$/.test(pin)) return { valid: false, error: 'Ingresá un PIN de cuatro dígitos.' };
  try {
    const record = readRecord();
    if (!record) return { valid: false, error: 'Todavía no hay un PIN configurado en este dispositivo.' };
    const candidate = await derivePinHash(pin, fromBase64(record.salt), record.iterations);
    return { valid: equalBytes(candidate, fromBase64(record.hash)) };
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : 'No se pudo verificar el PIN local.' };
  }
}
