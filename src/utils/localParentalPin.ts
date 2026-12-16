const STORAGE_KEY = 'miltvplus.parental-pin.v1';
const ITERATIONS = 150_000;
const MIN_ACCEPTED_ITERATIONS = 100_000;
const MAX_ACCEPTED_ITERATIONS = 500_000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

interface PinRecord {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
  failedAttempts: number;
  lockedUntil: number;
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
    const iterations = parsed.iterations;
    if (
      parsed.version !== 1
      || typeof parsed.salt !== 'string'
      || typeof parsed.hash !== 'string'
      || typeof iterations !== 'number'
      || !Number.isInteger(iterations)
      || iterations < MIN_ACCEPTED_ITERATIONS
      || iterations > MAX_ACCEPTED_ITERATIONS
    ) return null;

    // Validate encoded lengths and bound PBKDF2 work before trusting localStorage values.
    if (fromBase64(parsed.salt).length !== 16 || fromBase64(parsed.hash).length !== 32) return null;

    return {
      version: 1,
      salt: parsed.salt,
      hash: parsed.hash,
      iterations,
      failedAttempts: Number.isInteger(parsed.failedAttempts) && (parsed.failedAttempts ?? 0) >= 0
        && (parsed.failedAttempts ?? 0) < MAX_FAILED_ATTEMPTS
        ? parsed.failedAttempts ?? 0
        : 0,
      lockedUntil: Number.isFinite(parsed.lockedUntil) && (parsed.lockedUntil ?? 0) > 0
        ? parsed.lockedUntil ?? 0
        : 0,
    };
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

function persistRecord(record: PinRecord): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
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
      const currentVerification = await verifyLocalParentalPin(currentPin);
      if (!currentVerification.valid) {
        return { error: currentVerification.error || 'El PIN actual es incorrecto.' };
      }
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePinHash(pin, salt, ITERATIONS);
    const record: PinRecord = {
      version: 1,
      salt: toBase64(salt),
      hash: toBase64(hash),
      iterations: ITERATIONS,
      failedAttempts: 0,
      lockedUntil: 0,
    };
    if (!persistRecord(record)) return { error: 'No se pudo guardar el PIN de este dispositivo.' };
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

    const now = Date.now();
    if (record.lockedUntil > now) {
      const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
      return {
        valid: false,
        error: `Demasiados intentos. Esperá ${remainingSeconds} segundos antes de volver a intentar.`,
      };
    }

    const candidate = await derivePinHash(pin, fromBase64(record.salt), record.iterations);
    if (equalBytes(candidate, fromBase64(record.hash))) {
      if ((record.failedAttempts > 0 || record.lockedUntil > 0)
        && !persistRecord({ ...record, failedAttempts: 0, lockedUntil: 0 })) {
        return { valid: false, error: 'No se pudo actualizar el estado de seguridad del PIN local.' };
      }
      return { valid: true };
    }

    const failedAttempts = record.failedAttempts + 1;
    const nextRecord: PinRecord = failedAttempts >= MAX_FAILED_ATTEMPTS
      ? { ...record, failedAttempts: 0, lockedUntil: now + LOCKOUT_MS }
      : { ...record, failedAttempts };
    if (!persistRecord(nextRecord)) {
      return { valid: false, error: 'No se pudo registrar el intento. La protección local permanece cerrada.' };
    }
    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      return { valid: false, error: 'Demasiados intentos incorrectos. El PIN quedó bloqueado durante 30 segundos.' };
    }
    return {
      valid: false,
      error: `PIN incorrecto. Te quedan ${MAX_FAILED_ATTEMPTS - failedAttempts} intentos antes del bloqueo temporal.`,
    };
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : 'No se pudo verificar el PIN local.' };
  }
}
