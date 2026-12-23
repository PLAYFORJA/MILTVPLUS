import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import {
  accountService,
  type AccountSession,
  type TotpEnrollment,
  type TotpFactor,
} from '../services/accountService';

type AccountMode = 'login' | 'register' | 'recover' | 'reset' | 'mfa';

function getDisplayName(session: AccountSession): string {
  const value = session.user.user_metadata?.display_name;
  return typeof value === 'string' && value.trim() ? value.trim() : 'Mi cuenta';
}

function qrImageSource(value: string): string {
  if (value.startsWith('data:image/')) return value;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(value);
}

export const AccountView: React.FC = () => {
  const [mode, setMode] = useState<AccountMode>('login');
  const [session, setSession] = useState<AccountSession | null>(null);
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [pendingMfa, setPendingMfa] = useState<{ factorId: string; challengeId: string } | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [profileEditing, setProfileEditing] = useState(false);
  const [removingFactorId, setRemovingFactorId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const callback = await accountService.handleAuthCallback();
        const restored = await accountService.restoreSession();
        if (!active) return;
        setSession(restored);
        setDisplayName(restored ? getDisplayName(restored) : '');
        if (callback === 'recovery') {
          setMode('reset');
          setNotice('Verificamos el enlace. Elegí una contraseña nueva para tu cuenta.');
        } else if (callback === 'confirmed') {
          setMode('login');
          setNotice('Correo confirmado. Tu sesión está activa.');
        }
        if (restored) {
          const loadedFactors = await accountService.listFactors(restored.access_token);
          if (active) setFactors(loadedFactors);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'No se pudo recuperar la sesión.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la operación.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      if (password !== confirmPassword) throw new Error('Las contraseñas no coinciden.');
      if (!displayName.trim()) throw new Error('Ingresá el nombre que querés mostrar en tu perfil.');
      const result = await accountService.signUp(email, password, displayName);
      setPassword('');
      setConfirmPassword('');
      if (result.session) {
        setSession(result.session);
        setNotice('Tu cuenta está creada y la sesión está activa.');
      } else {
        setMode('login');
        setNotice('Si el correo es válido, recibirás un mensaje para confirmar la cuenta antes de iniciar sesión.');
      }
    });
  };

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      const result = await accountService.signIn(email, password);
      setPassword('');
      if (result.pendingMfa) {
        setPendingMfa(result.pendingMfa);
        setMode('mfa');
        setNotice('Tu cuenta tiene verificación en dos pasos. Ingresá el código de tu aplicación autenticadora.');
      } else if (result.session) {
        setSession(result.session);
        setDisplayName(getDisplayName(result.session));
        setFactors(await accountService.listFactors(result.session.access_token));
        setNotice('Sesión iniciada correctamente.');
      }
    });
  };

  const handleMfaLogin = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      if (!pendingMfa) throw new Error('El desafío de seguridad venció. Volvé a iniciar sesión.');
      const next = await accountService.verifySignInMfa(
        pendingMfa.factorId,
        pendingMfa.challengeId,
        verificationCode,
      );
      setSession(next);
      setDisplayName(getDisplayName(next));
      setFactors(await accountService.listFactors(next.access_token));
      setPendingMfa(null);
      setVerificationCode('');
      setMode('login');
      setNotice('Segundo factor verificado. Sesión protegida con AAL2.');
    });
  };

  const handleRecovery = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      await accountService.requestPasswordRecovery(email);
      setNotice('Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.');
      setMode('login');
    });
  };

  const handleResetPassword = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      if (newPassword.length < 8) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
      if (newPassword !== confirmPassword) throw new Error('Las contraseñas no coinciden.');
      const next = await accountService.updatePassword(newPassword);
      setSession(next);
      setNewPassword('');
      setConfirmPassword('');
      setMode('login');
      setNotice('Contraseña actualizada correctamente.');
    });
  };

  const refreshFactors = async (current: AccountSession) => {
    setFactors(await accountService.listFactors(current.access_token));
  };

  const beginTotpEnrollment = () => {
    void runAction(async () => {
      const next = await accountService.enrollTotp();
      setEnrollment(next);
      setVerificationCode('');
      setNotice('Escaneá el QR con Google Authenticator, Microsoft Authenticator, 1Password o una app TOTP compatible.');
    });
  };

  const verifyTotp = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      if (!enrollment) throw new Error('Primero generá el código QR de inscripción.');
      const next = await accountService.verifyTotpEnrollment(enrollment.id, verificationCode);
      setSession(next);
      setEnrollment(null);
      setVerificationCode('');
      await refreshFactors(next);
      setNotice('Verificación en dos pasos activada y confirmada por Supabase Auth.');
    });
  };

  const removeTotp = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      if (!removingFactorId) return;
      const next = await accountService.unenrollTotp(removingFactorId, verificationCode);
      setSession(next);
      setRemovingFactorId(null);
      setVerificationCode('');
      await refreshFactors(next);
      setNotice('Se quitó el factor TOTP después de verificar tu código.');
    });
  };

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    void runAction(async () => {
      const next = await accountService.updateDisplayName(displayName);
      setSession(next);
      setProfileEditing(false);
      setNotice('Perfil actualizado.');
    });
  };

  const handleSignOut = () => {
    void runAction(async () => {
      await accountService.signOut();
      setSession(null);
      setFactors([]);
      setEnrollment(null);
      setNotice('Sesión cerrada en este dispositivo.');
    });
  };

  useEffect(() => {
    if (!session?.access_token) return;
    let active = true;
    const restore = () => {
      if (document.visibilityState === 'hidden') return;
      void accountService.restoreSession().then((next) => {
        if (active) setSession(next);
      }).catch(() => undefined);
    };
    window.addEventListener('focus', restore);
    document.addEventListener('visibilitychange', restore);
    const refreshTimer = window.setInterval(restore, 5 * 60 * 1000);
    return () => {
      active = false;
      window.removeEventListener('focus', restore);
      document.removeEventListener('visibilitychange', restore);
      window.clearInterval(refreshTimer);
    };
  }, [session?.access_token]);

  const verifiedTotp = factors.find((factor) => factor.status === 'verified');
  const pendingTotp = factors.find((factor) => factor.status !== 'verified');

  if (loading) {
    return (
      <section className="account-v1">
        <div className="account-v1-panel account-v1-loading" role="status">Comprobando tu cuenta MILTVPLUS…</div>
      </section>
    );
  }

  return (
    <section className="account-v1">
      <header className="account-v1-header">
        <div className="account-v1-brand">
          <span className="account-v1-mark"><ShieldCheck aria-hidden="true" /></span>
          <div>
            <p className="account-v1-eyebrow">MILTVPLUS · IDENTIDAD Y SEGURIDAD</p>
            <h1>Mi cuenta</h1>
            <p>Acceso seguro, perfil y verificación en dos pasos.</p>
          </div>
        </div>
        <span className="account-v1-status"><span /> CONEXIÓN SEGURA</span>
      </header>

      {error && <div className="account-v1-message account-v1-error" role="alert">{error}</div>}
      {notice && <div className="account-v1-message account-v1-notice" role="status">{notice}</div>}

      {session && mode !== 'reset' ? (
        <div className="account-v1-grid">
          <article className="account-v1-panel account-v1-profile">
            <div className="account-v1-card-heading">
              <span className="account-v1-icon"><UserRound aria-hidden="true" /></span>
              <div><p className="account-v1-eyebrow">PERFIL PERSONAL</p><h2>Tu identidad</h2></div>
            </div>
            <div className="account-v1-user">
              <span className="account-v1-avatar">{(displayName || session.user.email || 'M').slice(0, 1).toUpperCase()}</span>
              <div><strong>{getDisplayName(session)}</strong><span>{session.user.email || 'Correo no disponible'}</span></div>
            </div>
            {profileEditing ? (
              <form className="account-v1-form" onSubmit={saveProfile}>
                <label>Nombre visible<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} required /></label>
                <div className="account-v1-actions">
                  <button className="account-v1-button" type="submit" disabled={busy}>Guardar perfil</button>
                  <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => { setDisplayName(getDisplayName(session)); setProfileEditing(false); }}>Cancelar</button>
                </div>
              </form>
            ) : (
              <button className="account-v1-button account-v1-button-outline" type="button" onClick={() => setProfileEditing(true)}>Editar nombre del perfil <ArrowRight aria-hidden="true" /></button>
            )}
            <div className="account-v1-account-meta">
              <span>Correo</span><strong>{session.user.email_confirmed_at ? 'Verificado' : 'Pendiente de confirmación'}</strong>
              <span>Sesión</span><strong>{session.expires_at > Date.now() / 1000 ? 'Activa · renovación automática al volver a abrir' : 'Requiere renovación'}</strong>
            </div>
            <button className="account-v1-button account-v1-button-danger" type="button" onClick={handleSignOut} disabled={busy}><LogOut aria-hidden="true" /> Cerrar sesión</button>
          </article>

          <article className="account-v1-panel account-v1-security">
            <div className="account-v1-card-heading">
              <span className="account-v1-icon"><LockKeyhole aria-hidden="true" /></span>
              <div><p className="account-v1-eyebrow">PROTECCIÓN DE ACCESO</p><h2>Verificación en dos pasos</h2></div>
            </div>
            <p className="account-v1-copy">Vinculá una aplicación autenticadora que genere códigos temporales. La activación solo se completa después de validar un código real con Supabase Auth.</p>
            {verifiedTotp ? (
              <div className="account-v1-factor">
                <CheckCircle2 aria-hidden="true" />
                <div><strong>Autenticador TOTP activo</strong><span>{verifiedTotp.friendly_name || 'MILTVPLUS'} · factor verificado</span></div>
              </div>
            ) : pendingTotp ? (
              <div className="account-v1-factor account-v1-factor-pending">
                <RefreshCw aria-hidden="true" />
                <div><strong>Inscripción pendiente</strong><span>Terminá la verificación para activar el segundo factor.</span></div>
              </div>
            ) : (
              <div className="account-v1-factor account-v1-factor-pending">
                <ShieldCheck aria-hidden="true" />
                <div><strong>Segundo factor no configurado</strong><span>Tu cuenta utiliza contraseña hasta que completes la inscripción TOTP.</span></div>
              </div>
            )}
            {!enrollment && !verifiedTotp && (
              <button className="account-v1-button" type="button" onClick={beginTotpEnrollment} disabled={busy}><Smartphone aria-hidden="true" /> Configurar autenticador TOTP</button>
            )}
            {enrollment && (
              <form className="account-v1-enrollment" onSubmit={verifyTotp}>
                <p className="account-v1-step">1 · Escaneá este código QR</p>
                <img src={qrImageSource(enrollment.totp.qr_code)} alt="Código QR de inscripción TOTP" />
                <p className="account-v1-step">Si no podés escanearlo, ingresá esta clave manualmente:</p>
                <code>{enrollment.totp.secret}</code>
                <label>2 · Código de tu aplicación autenticadora<input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 8))} minLength={6} maxLength={8} required /></label>
                <button className="account-v1-button" type="submit" disabled={busy || verificationCode.length < 6}>Verificar y activar TOTP</button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => { setEnrollment(null); setVerificationCode(''); }}>Cancelar inscripción</button>
              </form>
            )}
            {verifiedTotp && !removingFactorId && (
              <button className="account-v1-button account-v1-button-outline" type="button" onClick={() => setRemovingFactorId(verifiedTotp.id)}>Administrar o quitar autenticador</button>
            )}
            {removingFactorId && (
              <form className="account-v1-form" onSubmit={removeTotp}>
                <label>Confirmá con el código actual<input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 8))} minLength={6} maxLength={8} required /></label>
                <button className="account-v1-button account-v1-button-danger" type="submit" disabled={busy || verificationCode.length < 6}>Verificar y quitar TOTP</button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => { setRemovingFactorId(null); setVerificationCode(''); }}>Cancelar</button>
              </form>
            )}
            <p className="account-v1-footnote">Guardá tu clave de recuperación de forma segura. MILTVPLUS no puede recuperar un secreto TOTP perdido ni generar códigos de respaldo que Supabase no proporcione.</p>
          </article>
        </div>
      ) : (
        <div className="account-v1-auth-wrap">
          <article className="account-v1-panel account-v1-auth">
            <div className="account-v1-card-heading">
              <span className="account-v1-icon"><KeyRound aria-hidden="true" /></span>
              <div><p className="account-v1-eyebrow">CUENTA MILTVPLUS</p><h2>{mode === 'register' ? 'Crear cuenta' : mode === 'recover' ? 'Recuperar acceso' : mode === 'reset' ? 'Nueva contraseña' : mode === 'mfa' ? 'Verificación adicional' : 'Bienvenido de nuevo'}</h2></div>
            </div>
            {mode === 'mfa' ? (
              <form className="account-v1-form" onSubmit={handleMfaLogin}>
                <p className="account-v1-copy">Ingresá el código de seis dígitos que aparece en tu aplicación autenticadora para completar el inicio de sesión.</p>
                <label>Código TOTP<input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 8))} minLength={6} maxLength={8} required autoFocus /></label>
                <button className="account-v1-button" type="submit" disabled={busy || verificationCode.length < 6}>Verificar segundo factor <ArrowRight aria-hidden="true" /></button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => { setPendingMfa(null); setVerificationCode(''); setMode('login'); }}>Volver al inicio de sesión</button>
              </form>
            ) : mode === 'recover' ? (
              <form className="account-v1-form" onSubmit={handleRecovery}>
                <p className="account-v1-copy">Te enviaremos un enlace de un solo uso si existe una cuenta asociada al correo ingresado.</p>
                <label>Correo electrónico<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
                <button className="account-v1-button" type="submit" disabled={busy}>Enviar enlace de recuperación <Mail aria-hidden="true" /></button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => setMode('login')}><ArrowLeft aria-hidden="true" /> Volver</button>
              </form>
            ) : mode === 'reset' ? (
              <form className="account-v1-form" onSubmit={handleResetPassword}>
                <p className="account-v1-copy">Elegí una contraseña nueva para proteger tu cuenta.</p>
                <label>Nueva contraseña<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required /></label>
                <label>Repetir contraseña<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required /></label>
                <button className="account-v1-button" type="submit" disabled={busy}>Guardar contraseña <ArrowRight aria-hidden="true" /></button>
              </form>
            ) : mode === 'register' ? (
              <form className="account-v1-form" onSubmit={handleRegister}>
                <label>Nombre para tu perfil<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} required /></label>
                <label>Correo electrónico<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
                <label>Contraseña<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></label>
                <label>Repetir contraseña<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required /></label>
                <button className="account-v1-button" type="submit" disabled={busy}>Crear cuenta <ArrowRight aria-hidden="true" /></button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => setMode('login')}>Ya tengo una cuenta</button>
              </form>
            ) : (
              <form className="account-v1-form" onSubmit={handleLogin}>
                <label>Correo electrónico<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
                <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
                <button className="account-v1-button" type="submit" disabled={busy}>Iniciar sesión <ArrowRight aria-hidden="true" /></button>
                <button className="account-v1-button account-v1-button-quiet" type="button" onClick={() => setMode('recover')}>Olvidé mi contraseña</button>
                <div className="account-v1-divider"><span>O BIEN</span></div>
                <button className="account-v1-button account-v1-button-outline" type="button" onClick={() => setMode('register')}>Crear una cuenta nueva</button>
              </form>
            )}
          </article>
          <aside className="account-v1-side-note">
            <ShieldCheck aria-hidden="true" />
            <h3>Tu cuenta, protegida.</h3>
            <p>La autenticación, la recuperación de contraseña y los códigos TOTP se validan en Supabase Auth. Las contraseñas nunca se guardan en el almacenamiento local de MILTVPLUS.</p>
          </aside>
        </div>
      )}
    </section>
  );
};
