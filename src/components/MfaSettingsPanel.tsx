import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getUserFacingAuthError } from '../utils/userFacingErrors';
import { isValidSixDigitCode, sanitizeDigits } from '../utils/validation';
import { canEnrollBackupTotp, isVerifiedTotpFactor } from '../utils/mfaSessionGuard';

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: 'verified' | 'unverified';
}

interface Enrollment {
  id: string;
  qrCode: string;
  secret: string;
}

interface MfaChallenge {
  factorId: string;
  challengeId: string;
}

export const MfaSettingsPanel: React.FC<{ isSignedIn: boolean; onMfaVerified: () => Promise<void> | void }> = ({ isSignedIn, onMfaVerified }) => {
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [factorsLoaded, setFactorsLoaded] = useState(false);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assurance, setAssurance] = useState<'aal1' | 'aal2' | 'unknown'>('unknown');
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !isSignedIn) return;
    setError(null);
    setFactorsLoaded(false);
    const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors();
    if (factorError) throw factorError;
    setFactors((factorData.totp || []).map((factor) => ({
      id: factor.id,
      friendly_name: factor.friendly_name || undefined,
      status: factor.status as 'verified' | 'unverified',
    })));
    setFactorsLoaded(true);
    const { data: levelData, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError || !levelData) {
      setAssurance('unknown');
      throw levelError || new Error('No se pudo confirmar el nivel de seguridad de la sesión.');
    }
    setAssurance(levelData.currentLevel === 'aal2' ? 'aal2' : 'aal1');
  }, [isSignedIn]);

  useEffect(() => {
    let cancelled = false;
    if (!isSignedIn) {
      setFactors([]);
      setFactorsLoaded(false);
      setAssurance('unknown');
      setChallenge(null);
      setCode('');
      return;
    }
    setLoading(true);
    void refresh()
      .catch(() => { if (!cancelled) setError('No se pudo consultar el estado de la verificación en dos pasos. Intentá nuevamente más tarde.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isSignedIn, refresh]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await refresh();
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo consultar el estado de la verificación en dos pasos.'));
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: factors.some((factor) => factor.status === 'verified')
          ? 'MILTVPLUS · Autenticador de respaldo'
          : 'MILTVPLUS · Aplicación autenticadora',
      });
      if (enrollError) throw enrollError;
      setEnrollment({
        id: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setCode('');
      setMessage('Escaneá el QR con Google Authenticator, Microsoft Authenticator, 1Password o una app TOTP compatible.');
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo iniciar la configuración de la verificación en dos pasos.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !enrollment || !isValidSixDigitCode(code)) {
      setError('Ingresá el código de seis dígitos de tu aplicación autenticadora.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: enrollment.id });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: enrollment.id,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) throw verifyError;
      setEnrollment(null);
      setCode('');
      setMessage(factors.some((factor) => factor.status === 'verified')
        ? 'Autenticador de respaldo verificado. Conservás más de un método TOTP para recuperar el acceso.'
        : 'MFA activado y verificado. Tu sesión alcanzó el nivel de seguridad AAL2.');

      // The factor is already verified at this point. A later cloud-sync or
      // refresh failure must not be reported as a failed TOTP enrollment.
      let postVerificationWarning: string | null = null;
      try {
        await onMfaVerified();
      } catch {
        postVerificationWarning = 'MFA se verificó correctamente, pero no se pudo completar la sincronización de la cuenta. Reintentá cuando haya conexión.';
      }
      try {
        await refresh();
      } catch {
        postVerificationWarning = 'MFA se verificó correctamente, pero no se pudo actualizar el estado de seguridad. Reintentá la comprobación MFA.';
      }
      if (postVerificationWarning) setError(postVerificationWarning);
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo verificar el código. Revisá la hora del teléfono e intentá de nuevo.'));
    } finally {
      setLoading(false);
    }
  };

  const handleStartSessionChallenge = async (factorId: string) => {
    if (!supabase) return;
    const verifiedFactor = factors.find((factor) => factor.id === factorId && isVerifiedTotpFactor(factors, factorId));
    if (!verifiedFactor) {
      setError('No se encontró un factor TOTP verificado para esta cuenta.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: verifiedFactor.id });
      if (challengeError) throw challengeError;
      if (!data?.id) throw new Error('No se pudo iniciar el desafío de verificación.');
      setChallenge({ factorId: verifiedFactor.id, challengeId: data.id });
      setCode('');
      setMessage('Ingresá el código actual de tu aplicación autenticadora para recuperar la sesión protegida.');
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo iniciar la verificación en dos pasos.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySessionChallenge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !challenge || !isValidSixDigitCode(code)) {
      setError('Ingresá el código TOTP actual de seis dígitos.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: challenge.factorId,
        challengeId: challenge.challengeId,
        code,
      });
      if (verifyError) throw verifyError;
      setChallenge(null);
      setCode('');
      const { data: levelData, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (levelError || !levelData || levelData.currentLevel !== 'aal2') {
        setAssurance('unknown');
        setError('El código fue aceptado, pero no se pudo confirmar AAL2. Reintentá la comprobación MFA antes de continuar.');
        return;
      }
      setAssurance('aal2');
      setMessage('Sesión verificada con MFA. Se está reanudando la sincronización protegida.');
      let postVerificationWarning: string | null = null;
      try {
        await onMfaVerified();
      } catch {
        postVerificationWarning = 'MFA verificado correctamente, pero no se pudo completar la sincronización de la cuenta. Reintentá cuando haya conexión.';
      }
      try {
        await refresh();
      } catch {
        postVerificationWarning = 'MFA verificado correctamente, pero no se pudo actualizar el estado de seguridad. Reintentá la comprobación MFA.';
      }
      if (postVerificationWarning) setError(postVerificationWarning);
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo verificar el código de seguridad.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (factorId: string) => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId });
      if (removeError) throw removeError;

      // From here on, unenrollment has succeeded on the server. Keep later
      // session/sync failures separate so they cannot falsely report removal failure.
      setFactors((current) => current.filter((factor) => factor.id !== factorId));
      if (challenge?.factorId === factorId) {
        setChallenge(null);
        setCode('');
      }
      setMessage('El segundo factor se quitó de esta cuenta.');

      const postRemovalWarnings: string[] = [];
      try {
        const { error: sessionRefreshError } = await supabase.auth.refreshSession();
        if (sessionRefreshError) {
          postRemovalWarnings.push('No se pudo renovar inmediatamente el token de sesión. Cerrá y volvé a iniciar sesión para actualizar el nivel de seguridad.');
        }
      } catch {
        postRemovalWarnings.push('No se pudo renovar inmediatamente el token de sesión. Cerrá y volvé a iniciar sesión para actualizar el nivel de seguridad.');
      }

      try {
        await onMfaVerified();
      } catch {
        postRemovalWarnings.push('La eliminación se completó, pero no se pudo sincronizar el estado de la cuenta. Reintentá cuando haya conexión.');
      }

      try {
        await refresh();
      } catch {
        setAssurance('unknown');
        postRemovalWarnings.push('La eliminación se completó, pero no se pudo actualizar el estado MFA. Volvé a comprobarlo antes de continuar.');
      }

      if (postRemovalWarnings.length > 0) setError(postRemovalWarnings.join(' '));
    } catch (err) {
      setError(getUserFacingAuthError(err, 'No se pudo quitar el segundo factor. Es posible que debas verificar tu identidad primero.'));
    } finally {
      setLoading(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="miltv-card rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-[var(--accent-cyan)]" />
          <div>
            <div className="text-sm font-bold text-[var(--text-primary)]">Autenticación de dos factores (TOTP)</div>
            <p className="text-xs text-[var(--text-secondary)]">Iniciá sesión para activar un segundo factor real en tu cuenta.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="miltv-card space-y-4 rounded-2xl p-5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-[var(--accent-cyan)]" />
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Verificación en dos pasos (MFA)</h3>
            <p className="text-xs text-[var(--text-secondary)]">Códigos temporales de una app autenticadora (TOTP).</p>
          </div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[10px] font-bold ${factorsLoaded && assurance === 'aal2' && factors.some((factor) => factor.status === 'verified') ? 'border-emerald-400/40 text-emerald-200' : 'border-amber-400/40 text-amber-200'}`}>
          {loading ? 'Comprobando…' : !factorsLoaded || assurance === 'unknown' ? 'Estado sin verificar' : factors.some((factor) => factor.status === 'verified') ? `Activo · ${assurance.toUpperCase()}` : 'No activado'}
        </span>
      </div>

      {factors.filter((factor) => factor.status === 'verified').map((factor) => (
        <div key={factor.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-primary)]">{factor.friendly_name || 'Aplicación autenticadora'}</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Segundo factor verificado en tu cuenta.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {assurance === 'aal1' && !challenge && (
              <button type="button" disabled={loading} onClick={() => void handleStartSessionChallenge(factor.id)} className="tv-focus rounded-lg border border-[var(--accent-cyan)]/50 px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                Verificar con este autenticador
              </button>
            )}
            <button type="button" disabled={loading || assurance !== 'aal2'} onClick={() => void handleRemove(factor.id)} className="tv-focus inline-flex items-center gap-2 rounded-lg border border-rose-400/40 px-3 py-2 text-xs font-semibold text-rose-200 disabled:opacity-50">
              <Trash2 className="h-3.5 w-3.5" /> Quitar factor
            </button>
          </div>
        </div>
      ))}

      {enrollment ? (
        <form onSubmit={handleVerifyEnrollment} className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">1. Escaneá este QR desde tu app autenticadora. 2. Ingresá el código actual para confirmar el alta.</p>
          {enrollment.qrCode.startsWith('data:image/') && <img src={enrollment.qrCode} alt="Código QR para configurar MFA" className="mx-auto h-48 w-48 rounded-lg bg-white p-2" />}
          <div className="break-all rounded-lg bg-black/20 p-3 text-[11px] text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">Clave manual:</span> {enrollment.secret}
          </div>
          <input value={code} onChange={(event) => setCode(sanitizeDigits(event.target.value, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="Código de 6 dígitos" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-center font-mono text-lg tracking-[0.3em] text-white" />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={loading || code.length !== 6} className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{loading ? 'Verificando…' : 'Verificar y activar MFA'}</button>
            <button type="button" onClick={() => { setEnrollment(null); setCode(''); }} className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs text-[var(--text-secondary)]">Cancelar alta</button>
          </div>
        </form>
      ) : !factorsLoaded ? (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
          <p className="mb-3 text-xs text-amber-100">No se pudo confirmar todavía si esta cuenta tiene factores registrados. No se ofrecerá un alta nueva hasta completar la consulta.</p>
          <button type="button" disabled={loading} onClick={() => void handleRefresh()} className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {loading ? 'Comprobando…' : 'Reintentar consulta MFA'}
          </button>
        </div>
      ) : factors.every((factor) => factor.status !== 'verified') ? (
        <button type="button" disabled={loading} onClick={() => void handleEnroll()} className="tv-focus rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {loading ? <><Loader2 className="mr-2 inline h-3.5 w-3.5 animate-spin" /> Preparando…</> : 'Configurar app autenticadora'}
        </button>
      ) : assurance === 'unknown' ? (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
          <p className="mb-3 text-xs text-amber-100">El factor está registrado, pero no se pudo confirmar el nivel de seguridad. El acceso a datos protegidos permanece pausado hasta verificarlo.</p>
          <button type="button" disabled={loading} onClick={() => void handleRefresh()} className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            {loading ? 'Comprobando…' : 'Reintentar comprobación MFA'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Hay {factors.filter((factor) => factor.status === 'verified').length} autenticador(es) TOTP verificado(s). Para reducir el riesgo de perder el acceso, registrá otro autenticador en un dispositivo independiente.
          </p>
          {canEnrollBackupTotp({
            factorsLoaded,
            assurance,
            verifiedFactorCount: factors.filter((factor) => factor.status === 'verified').length,
          }) && (
            <button type="button" disabled={loading} onClick={() => void handleEnroll()} className="tv-focus rounded-xl border border-[var(--accent-cyan)]/50 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
              {loading ? 'Preparando…' : 'Agregar autenticador de respaldo'}
            </button>
          )}
          {assurance === 'aal1' && <p className="text-[11px] text-[var(--text-secondary)]">Verificá primero esta sesión con un autenticador existente para poder agregar otro método.</p>}
        </div>
      )}

      {factors.some((factor) => factor.status === 'verified') && assurance === 'aal1' && (
        challenge ? (
          <form onSubmit={handleVerifySessionChallenge} className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
            <p className="text-xs text-amber-100">La sesión está en AAL1. Confirmá tu código TOTP para recuperar el acceso a los datos protegidos.</p>
            <input
              value={code}
              onChange={(event) => setCode(sanitizeDigits(event.target.value, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="Código de 6 dígitos"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-center font-mono text-lg tracking-[0.3em] text-white"
            />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={loading || !isValidSixDigitCode(code)} className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                {loading ? 'Verificando…' : 'Confirmar sesión AAL2'}
              </button>
              <button type="button" disabled={loading} onClick={() => { setChallenge(null); setCode(''); }} className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs text-[var(--text-secondary)] disabled:opacity-50">Cancelar</button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
            <p className="mb-3 text-xs text-amber-100">La sesión está en AAL1. Elegí arriba el autenticador al que todavía tengas acceso; podés usar el principal o el de respaldo.</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Si perdiste acceso a todos los autenticadores, la recuperación todavía requiere asistencia del administrador y verificación de identidad.</p>
          </div>
        )
      )}
      {message && <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/5 p-3 text-xs text-emerald-200">{message}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/5 p-3 text-xs text-rose-200">{error}</p>}
      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">Guardá la app autenticadora en un dispositivo seguro. La app no almacena el secreto TOTP en el perfil ni marca MFA como activo hasta que se verifica el primer código.</p>
    </section>
  );
};
