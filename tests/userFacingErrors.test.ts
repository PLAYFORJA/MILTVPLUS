import test from 'node:test';
import assert from 'node:assert/strict';
import { getUserFacingAuthError, getUserFacingServiceError } from '../src/utils/userFacingErrors.ts';

test('auth errors are translated to clear messages without exposing internal providers or endpoints', () => {
  const fallback = 'No se pudo completar el acceso. Intentá nuevamente.';
  const cases = [
    ['Invalid login credentials', 'El correo o la contraseña no son correctos.'],
    ['User already registered', 'Ya existe una cuenta con ese correo. Probá iniciar sesión o recuperar la contraseña.'],
    ['Email not confirmed', 'Todavía tenés que confirmar tu correo. Revisá tu bandeja de entrada y correo no deseado.'],
    ['Too many requests', 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.'],
    ['Failed to fetch https://auth.example.invalid/rest/v1', 'No pudimos conectar con el servicio. Revisá tu conexión e intentá nuevamente.'],
    ['unexpected SQL relation error from Supabase', fallback],
  ];
  for (const [source, expected] of cases) {
    const message = getUserFacingAuthError(new Error(source), fallback);
    assert.equal(message, expected);
    assert.doesNotMatch(message, /supabase|postgres|sql|https?:\/\//i);
  }
});

test('service errors only expose approved session and MFA guidance', () => {
  assert.equal(getUserFacingServiceError(new Error('MFA_REQUIRED'), 'Error'), 'Completá la verificación en dos pasos para continuar.');
  assert.equal(getUserFacingServiceError(new Error('SESSION_REQUIRED'), 'Error'), 'Iniciá sesión nuevamente para continuar.');
  assert.equal(getUserFacingServiceError(new Error('Supabase: table profiles does not exist'), 'No se pudieron cargar los datos.'), 'No se pudieron cargar los datos.');
});
