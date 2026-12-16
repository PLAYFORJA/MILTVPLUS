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

type PinRecordState =
  | { status: 'missing' }
  | { status: 'valid'; record: PinRecord }
  | { status: 'invalid' };

function readRecordState(): PinRecordState {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { status: 'invalid' };
  }
  if (raw === null) return { status: 'missing' };

  try {
    const parsed = JSON.parse(raw) as Partial<PinRecord>;
    const iterations = parsed.iterations;
    const failedAttempts = parsed.failedAttempts;
    const lockedUntil = parsed.lockedUntil;
    if (
      parsed.version !== 1
      || typeof parsed.salt !== 'string'
      || typeof parsed.hash !== 'string'
      || typeof iterations !== 'number'
      || !Number.isInteger(iterations)
      || iterations < MIN_ACCEPTED_ITERATIONS
      || iterations > MAX_ACCEPTED_ITERATIONS
      || typeof failedAttempts !== 'number'
      || !Number.isInteger(failedAttempts)
      || failedAttempts < 0
      || failedAttempts >= MAX_FAILED_ATTEMPTS
      || typeof lockedUntil !== 'number'
      || !Number.isFinite(lockedUntil)
      || lockedUntil < 0
      || lockedUntil > Date.now() + LOCKOUT_MS + 5_000
    ) return { status: 'invalid' };

    // Validate encoded lengths and bound PBKDF2 work before trusting localStorage values.
    if (fromBase64(parsed.salt).length !== 16 || fromBase64(parsed.hash).length !== 32) {
      return { status: 'invalid' };
    }

    return {
      status: 'valid',
      record: {
        version: 1,
        salt: parsed.salt,
        hash: parsed.hash,
        iterations,
        failedAttempts,
        lockedUntil,
      },
    };
  } catch {
    return { status: 'invalid' };
  }
}

function hasSameCredential(left: PinRecord, right: PinRecord): boolean {
  return left.version === right.version
    && left.salt === right.salt
    && left.hash === right.hash
    && left.iterations === right.iterations;
}

function getLockoutError(lockedUntil: number, now: number): string {
  const remainingSeconds = Math.ceil((lockedUntil - now) / 1000);
  return `Demasiados intentos. Esperá ${remainingSeconds} segundos antes de volver a intentar.`;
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
  const state = readRecordState();
  if (state.status === 'invalid') {
    return {
      configured: false,
      error: 'La protección local está dañada. No se permite crear un PIN nuevo ni acceder a la Zona Privada.',
    };
  }
  return { configured: state.status === 'valid' };
}

export async function setLocalParentalPin(pin: string, currentPin = ''): Promise<{ error?: string }> {
  if (!/^\d{4}$/.test(pin)) return { error: 'El PIN debe tener exactamente cuatro dígitos.' };
  try {
    const existingState = readRecordState();
    if (existingState.status === 'invalid') {
      return { error: 'La protección local está dañada. No se permite reemplazar el PIN sin verificar el anterior.' };
    }
    if (existingState.status === 'valid') {
      if (!/^\d{4}$/.test(currentPin)) return { error: 'Ingresá el PIN actual para cambiarlo.' };
      const currentVerification = await verifyLocalParentalPin(currentPin);
      if (!currentVerification.valid) {
        return { error: currentVerification.error || 'El PIN actual es incorrecto.' };
      }
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePinHash(pin, salt, ITERATIONS);

    // PBKDF2 yields to the event loop. Re-read before committing so a concurrent
    // verification or PIN change cannot be overwritten using a stale snapshot.
    const latestState = readRecordState();
    if (existingState.status === 'missing') {
      if (latestState.status !== 'missing') {
        return { error: 'El PIN se configuró en otra operación. No se sobrescribieron los cambios.' };
      }
    } else if (
      latestState.status !== 'valid'
      || !hasSameCredential(existingState.record, latestState.record)
    ) {
      return { error: 'El PIN cambió durante la operación. Volvé a verificar el PIN actual.' };
    } else if (latestState.record.lockedUntil > Date.now()) {
      return { error: getLockoutError(latestState.record.lockedUntil, Date.now()) };
    }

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
    const recordState = readRecordState();
    if (recordState.status === 'missing') {
      return { valid: false, error: 'Todavía no hay un PIN configurado en este dispositivo.' };
    }
    if (recordState.status === 'invalid') {
      return { valid: false, error: 'La protección local está dañada. No se puede verificar el PIN ni abrir la Zona Privada.' };
    }
    const record = recordState.record;

    const now = Date.now();
    if (record.lockedUntil > now) {
      return { valid: false, error: getLockoutError(record.lockedUntil, now) };
    }

    const candidate = await derivePinHash(pin, fromBase64(record.salt), record.iterations);

    // Multiple PBKDF2 operations can finish in any order. Merge each result into
    // the latest counters instead of writing the stale attempt count captured above.
    // The read/check/write section below is synchronous, so attempts in this runtime
    // cannot overwrite one another's failed-attempt updates.
    const latestState = readRecordState();
    if (
      latestState.status !== 'valid'
      || !hasSameCredential(record, latestState.record)
    ) {
      return { valid: false, error: 'El PIN cambió durante la verificación. Volvé a intentarlo.' };
    }

    const latestRecord = latestState.record;
    const checkedAt = Date.now();
    if (latestRecord.lockedUntil > checkedAt) {
      return { valid: false, error: getLockoutError(latestRecord.lockedUntil, checkedAt) };
    }

    if (equalBytes(candidate, fromBase64(record.hash))) {
      if ((latestRecord.failedAttempts > 0 || latestRecord.lockedUntil > 0)
        && !persistRecord({ ...latestRecord, failedAttempts: 0, lockedUntil: 0 })) {
        return { valid: false, error: 'No se pudo actualizar el estado de seguridad del PIN local.' };
      }
      return { valid: true };
    }

    const failedAttempts = latestRecord.failedAttempts + 1;
    const nextRecord: PinRecord = failedAttempts >= MAX_FAILED_ATTEMPTS
      ? { ...latestRecord, failedAttempts: 0, lockedUntil: checkedAt + LOCKOUT_MS }
      : { ...latestRecord, failedAttempts };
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
