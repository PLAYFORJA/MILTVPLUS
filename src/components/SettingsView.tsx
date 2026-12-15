import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  PlayCircle,
  MonitorSmartphone,
  Ban,
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  Globe,
  History,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  Search,
  Volume2,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Star,
  Sun,
  Tv,
  User,
  Users,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  signInWithSupabase,
  signOutSupabase,
  signUpWithSupabase,
  updatePasswordSupabase,
  setParentalPinSupabase,
  sendPasswordRecoverySupabase,
  updateAccountEmailSupabase,
  supabase,
} from '../lib/supabase';
import {
  AccountState,
  AppearanceState,
  AppTheme,
  Channel,
  ControlsRegionState,
  FontSizeMode,
  PrivacyState,
  ScreenMode,
  SettingsSubView,
  WatchHistoryEntry,
} from '../types/tv';
import { SettingsExtendedViews } from './SettingsExtendedViews';
import { SettingsUpdatesView } from './SettingsUpdatesView';
import { MfaSettingsPanel } from './MfaSettingsPanel';
import { isValidSixDigitCode, sanitizeDigits } from '../utils/validation';
import { getNewPasswordPolicyError, MIN_NEW_PASSWORD_LENGTH } from '../utils/passwordPolicy';
import { getVerifiedTotpFactors } from '../utils/mfaSessionGuard';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { formatTimeInTimeZone } from '../utils/dateTime';

const TIME_ZONE_OPTIONS = [
  { value: 'America/Argentina/Buenos_Aires', label: 'Argentina · Buenos Aires' },
  { value: 'America/Argentina/Cordoba', label: 'Argentina · Córdoba' },
  { value: 'America/Sao_Paulo', label: 'Brasil · São Paulo' },
  { value: 'America/Santiago', label: 'Chile · Santiago' },
  { value: 'America/Montevideo', label: 'Uruguay · Montevideo' },
  { value: 'America/Bogota', label: 'Colombia · Bogotá' },
  { value: 'America/Lima', label: 'Perú · Lima' },
  { value: 'America/Mexico_City', label: 'México · Ciudad de México' },
  { value: 'America/New_York', label: 'Estados Unidos · Nueva York' },
  { value: 'America/Chicago', label: 'Estados Unidos · Chicago' },
  { value: 'America/Denver', label: 'Estados Unidos · Denver' },
  { value: 'America/Los_Angeles', label: 'Estados Unidos · Los Ángeles' },
  { value: 'America/Toronto', label: 'Canadá · Toronto' },
  { value: 'America/Vancouver', label: 'Canadá · Vancouver' },
  { value: 'Europe/London', label: 'Reino Unido · Londres' },
  { value: 'Europe/Madrid', label: 'España · Madrid' },
  { value: 'Europe/Paris', label: 'Francia · París' },
  { value: 'Europe/Berlin', label: 'Alemania · Berlín' },
  { value: 'Europe/Rome', label: 'Italia · Roma' },
  { value: 'Europe/Lisbon', label: 'Portugal · Lisboa' },
  { value: 'Africa/Johannesburg', label: 'Sudáfrica · Johannesburgo' },
  { value: 'Asia/Dubai', label: 'Emiratos Árabes · Dubái' },
  { value: 'Asia/Kolkata', label: 'India · Calcuta' },
  { value: 'Asia/Singapore', label: 'Singapur' },
  { value: 'Asia/Tokyo', label: 'Japón · Tokio' },
  { value: 'Asia/Seoul', label: 'Corea del Sur · Seúl' },
  { value: 'Australia/Sydney', label: 'Australia · Sídney' },
  { value: 'Pacific/Auckland', label: 'Nueva Zelanda · Auckland' },
  { value: 'UTC', label: 'UTC' },
] as const;


interface SettingsViewProps {
  subView: SettingsSubView;
  onChangeSubView: (view: SettingsSubView) => void;
  account: AccountState;
  onUpdateAccount: (next: AccountState) => void;
  onAuthSessionChanged: () => void;
  privacy: PrivacyState;
  onUpdatePrivacy: (next: PrivacyState) => void;
  appearance: AppearanceState;
  onUpdateAppearance: (next: AppearanceState) => void;
  controls: ControlsRegionState;
  onUpdateControls: (next: ControlsRegionState) => void;
  history: WatchHistoryEntry[];
  onClearHistory: () => void;
  onResetLocalData: () => void;
  onSyncChannels: (channels: Channel[]) => void;
  isAdultUnlocked: boolean;
  onToggleAdultLockSession: () => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`tv-focus relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors ${
      checked
        ? 'border-[var(--accent-cyan)] bg-[var(--accent)] shadow-[var(--glow-active)]'
        : 'border-slate-600 bg-slate-800'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
        checked ? 'translate-x-7' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  subView,
  onChangeSubView,
  account,
  onUpdateAccount,
  onAuthSessionChanged,
  privacy,
  onUpdatePrivacy,
  appearance,
  onUpdateAppearance,
  controls,
  onUpdateControls,
  history,
  onClearHistory,
  onResetLocalData,
  isAdultUnlocked,
  onToggleAdultLockSession,
}) => {
  // Cuentas interactive states
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(account.username);
  const [draftEmail, setDraftEmail] = useState(account.email);
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [showProfilesBox, setShowProfilesBox] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  const [appVersionInfo, setAppVersionInfo] = useState<{
    version: string;
    buildDate: string;
    releaseNotes: string[];
  } | null>(null);

  useEffect(() => {
    if (!hasApiBackend()) {
      setAppVersionInfo(null);
      return;
    }
    let cancelled = false;
    void fetch(resolveApiUrl('/api/app/version'), { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('No se pudo consultar la versión.');
        return response.json() as Promise<{ version: string; buildDate: string; releaseNotes: string[] }>;
      })
      .then((info) => {
        if (!cancelled) setAppVersionInfo(info);
      })
      .catch(() => {
        if (!cancelled) setAppVersionInfo(null);
      });
    return () => { cancelled = true; };
  }, []);

  // Supabase Auth form states
  const [settingsQuery, setSettingsQuery] = useState('');
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [loginMfaChallenge, setLoginMfaChallenge] = useState<{ factorId: string; challengeId: string } | null>(null);
  const [loginMfaFactors, setLoginMfaFactors] = useState<{ id: string; label: string }[]>([]);
  const [loginMfaCode, setLoginMfaCode] = useState('');
  const [loginMfaLoading, setLoginMfaLoading] = useState(false);

  // Resume an existing AAL1 session without forcing the user to enter their password again.
  useEffect(() => {
    const authClient = supabase;
    if (account.signedIn || !authClient) return;
    let cancelled = false;
    const resumePendingMfaChallenge = async () => {
      try {
        const { data: sessionData, error: sessionError } = await authClient.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session?.user) return;

        const { data: assurance, error: assuranceError } = await authClient.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError || !assurance) {
          throw assuranceError || new Error('No se pudo comprobar el nivel MFA de la sesión guardada.');
        }
        if (assurance.currentLevel !== 'aal1' || assurance.nextLevel !== 'aal2') return;

        const { data: factors, error: factorsError } = await authClient.auth.mfa.listFactors();
        if (factorsError) throw factorsError;
        const verifiedFactors = getVerifiedTotpFactors(factors?.totp || []);
        if (verifiedFactors.length === 0) {
          if (!cancelled) {
            setShowAuthForm(true);
            setAuthMessage('La sesión guardada requiere MFA, pero no se encontró un autenticador verificado. Contactá al soporte para recuperar el acceso.');
          }
          return;
        }

        const factorOptions = verifiedFactors.map((factor, index) => ({
          id: factor.id,
          label: factor.friendly_name?.trim() || `Autenticador ${index + 1}`,
        }));
        const selectedFactor = verifiedFactors[0];
        const { data: challenge, error: challengeError } = await authClient.auth.mfa.challenge({ factorId: selectedFactor.id });
        if (challengeError || !challenge?.id) {
          throw challengeError || new Error('No se pudo iniciar el desafío MFA de la sesión guardada.');
        }
        if (cancelled) return;

        setAuthMode('login');
        setShowAuthForm(true);
        setLoginMfaFactors(factorOptions);
        setLoginMfaChallenge({ factorId: selectedFactor.id, challengeId: challenge.id });
        setLoginMfaCode('');
        setAuthMessage('Encontramos tu sesión guardada. Confirmá el código TOTP para recuperar el acceso a tu cuenta.');
      } catch (error) {
        if (!cancelled) {
          setShowAuthForm(true);
          setAuthMessage(error instanceof Error ? error.message : 'No se pudo reanudar la verificación MFA de la sesión guardada.');
        }
      }
    };
    void resumePendingMfaChallenge();
    return () => { cancelled = true; };
  }, [account.signedIn]);

  // Privacidad interactive states
  const [activePrivacyPanel, setActivePrivacyPanel] = useState<
    null | 'data' | 'history' | 'block' | 'localData'
  >('block');
  const [pinDraft, setPinDraft] = useState('');
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [confirmPinDraft, setConfirmPinDraft] = useState('');
  const [pinUpdated, setPinUpdated] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showLocalResetConfirmation, setShowLocalResetConfirmation] = useState(false);
  const [privacyExportMessage, setPrivacyExportMessage] = useState<string | null>(null);

  const handleExportPrivacyData = () => {
    try {
      const exportData = {
        product: 'MILTVPLUS',
        exportType: 'profile-and-local-activity',
        exportedAt: new Date().toISOString(),
        account: {
          username: account.username,
          email: account.email,
          profiles: account.profiles,
          activeProfileId: account.activeProfileId,
        },
        privacy,
        controls: {
          language: controls.language,
          country: controls.country,
          timezone: controls.timezone,
          remoteNavigationHints: controls.remoteNavigationHints,
          autoPlayOnSelect: controls.autoPlayOnSelect,
        },
        watchHistory: history,
        excludedForSecurity: [
          'Contraseñas y tokens de sesión',
          'Secretos de autenticación en dos pasos',
          'PIN parental',
        ],
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `miltvplus-datos-personales-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPrivacyExportMessage('Se descargó el perfil y el historial disponibles en este dispositivo. No contiene contraseñas, sesiones, secretos MFA ni PIN parental.');
    } catch {
      setPrivacyExportMessage('No se pudo exportar la información. Volvé a intentarlo.');
    }
  };

  useEffect(() => {
    try {
      if (window.localStorage.getItem('miltvplus_password_recovery_pending_v1') === '1') {
        window.localStorage.removeItem('miltvplus_password_recovery_pending_v1');
        setShowPasswordBox(true);
        setPasswordStatus('Elegí una nueva contraseña para completar la recuperación de tu cuenta.');
      }
    } catch {
      // The user can still open the password form manually.
    }
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    const requestedEmail = draftEmail.trim() || account.email;
    let nextEmail = requestedEmail;
    setProfileStatus(null);
    if (account.signedIn && requestedEmail.toLowerCase() !== account.email.toLowerCase()) {
      const result = await updateAccountEmailSupabase(requestedEmail);
      if (result.error) {
        setProfileStatus(result.error);
        return;
      }
      if (result.confirmationSent) {
        nextEmail = account.email;
        setProfileStatus('Solicitamos el cambio de correo. Revisá la bandeja del correo nuevo y confirmá el enlace; la cuenta conservará el correo actual hasta completar esa confirmación.');
      } else {
        nextEmail = requestedEmail;
        setProfileStatus('El correo de la cuenta se actualizó correctamente.');
      }
    }
    onUpdateAccount({
      ...account,
      username: draftName.trim(),
      email: nextEmail,
      profiles: account.profiles.map((profile) =>
        profile.id === account.activeProfileId
          ? { ...profile, name: draftName.trim(), email: nextEmail }
          : profile
      ),
    });
    setEditingProfile(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const passwordError = getNewPasswordPolicyError(newPassword);
    if (passwordError) {
      setPasswordStatus(passwordError);
      return;
    }
    try {
      const res = await updatePasswordSupabase(newPassword);
      if (res.error) {
        setPasswordStatus(res.error);
        return;
      }
      setPasswordStatus('Contraseña actualizada correctamente.');
      setNewPassword('');
      onAuthSessionChanged();
      window.setTimeout(() => {
        setPasswordStatus(null);
        setShowPasswordBox(false);
      }, 1800);
    } catch (error) {
      setPasswordStatus(error instanceof Error
        ? error.message
        : 'No se pudo actualizar la contraseña. Comprobá la conexión e intentá nuevamente.');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim()) {
      setAuthMessage('Ingresá un correo electrónico válido.');
      return;
    }
    if (authMode === 'register') {
      const passwordError = getNewPasswordPolicyError(authPassword);
      if (passwordError) {
        setAuthMessage(passwordError);
        return;
      }
    } else if (authPassword.length < 6) {
      setAuthMessage('Ingresá tu contraseña actual.');
      return;
    }
    setAuthLoading(true);
    setAuthMessage(null);
    if (authMode === 'login') {
      setLoginMfaChallenge(null);
      setLoginMfaFactors([]);
      setLoginMfaCode('');
    }

    try {
      if (authMode === 'login') {
        const res = await signInWithSupabase(authEmail.trim(), authPassword);
        if (res.error) {
          setAuthMessage(res.error);
          return;
        }
        if (supabase) {
          const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (assuranceError) {
            setAuthMessage('No se pudo comprobar el nivel de seguridad de la sesión.');
            return;
          }
          if (assurance.currentLevel === 'aal1' && assurance.nextLevel === 'aal2') {
            const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
            const verifiedFactors = getVerifiedTotpFactors(factors?.totp || []);
            if (factorsError || verifiedFactors.length === 0) {
              setAuthMessage('La cuenta requiere MFA, pero no se pudo localizar un factor autenticador verificado.');
              return;
            }
            const factorOptions = verifiedFactors.map((factor, index) => ({
              id: factor.id,
              label: factor.friendly_name?.trim() || `Autenticador ${index + 1}`,
            }));
            setLoginMfaFactors(factorOptions);
            const selectedFactor = verifiedFactors[0];
            const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: selectedFactor.id });
            if (challengeError || !challenge?.id) {
              setAuthMessage(challengeError?.message || 'Supabase no devolvió un desafío MFA válido.');
              return;
            }
            setLoginMfaChallenge({ factorId: selectedFactor.id, challengeId: challenge.id });
            setLoginMfaCode('');
            setAuthMessage(factorOptions.length > 1
              ? 'La cuenta tiene varios autenticadores verificados. Podés elegir el principal o el de respaldo antes de ingresar el código.'
              : 'La cuenta tiene verificación en dos pasos. Ingresá el código de tu app autenticadora.');
            return;
          }
        }
        setAuthMessage('Sesión iniciada y sincronizada con Supabase.');
        setShowAuthForm(false);
        setAuthPassword('');
        setLoginMfaChallenge(null);
        onAuthSessionChanged();
      } else {
        const res = await signUpWithSupabase(
          authEmail.trim(),
          authPassword,
          authUsername.trim() || authEmail.split('@')[0]
        );
        if (res.error) {
          setAuthMessage(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setAuthMessage('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.');
        } else {
          setAuthMessage('Registro completado y conectado con Supabase.');
          setShowAuthForm(false);
          onAuthSessionChanged();
        }
        setAuthPassword('');
      }
    } catch (error) {
      setAuthMessage(error instanceof Error
        ? error.message
        : 'No se pudo completar la autenticación. Comprobá tu conexión e intentá nuevamente.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyLoginMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !loginMfaChallenge || !isValidSixDigitCode(loginMfaCode)) {
      setAuthMessage('Ingresá el código de seis dígitos de tu app autenticadora.');
      return;
    }
    setLoginMfaLoading(true);
    setAuthMessage(null);
    try {
      const { error } = await supabase.auth.mfa.verify({
        factorId: loginMfaChallenge.factorId,
        challengeId: loginMfaChallenge.challengeId,
        code: loginMfaCode,
      });
      if (error) {
        setAuthMessage(error.message);
        return;
      }
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance.currentLevel !== 'aal2') {
        setAuthMessage('El código fue aceptado, pero la sesión no alcanzó AAL2. Volvé a iniciar sesión.');
        return;
      }
      setLoginMfaChallenge(null);
      setLoginMfaFactors([]);
      setLoginMfaCode('');
      setAuthMessage('Verificación MFA correcta. Sesión protegida con AAL2.');
      setShowAuthForm(false);
      setAuthPassword('');
      onAuthSessionChanged();
    } catch (error) {
      setAuthMessage(error instanceof Error
        ? error.message
        : 'No se pudo completar la verificación MFA. Intentá nuevamente.');
    } finally {
      setLoginMfaLoading(false);
    }
  };

  const handleSelectLoginMfaFactor = async (factorId: string) => {
    if (!supabase || !loginMfaChallenge || loginMfaLoading) return;
    const selectedFactor = loginMfaFactors.find((factor) => factor.id === factorId);
    if (!selectedFactor || selectedFactor.id === loginMfaChallenge.factorId) return;

    setLoginMfaLoading(true);
    setAuthMessage(null);
    try {
      const { data, error } = await supabase.auth.mfa.challenge({ factorId: selectedFactor.id });
      if (error || !data?.id) throw error || new Error('Supabase no devolvió un desafío MFA válido.');
      setLoginMfaChallenge({ factorId: selectedFactor.id, challengeId: data.id });
      setLoginMfaCode('');
      setAuthMessage(`Autenticador seleccionado: ${selectedFactor.label}. Ingresá su código actual de seis dígitos.`);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'No se pudo iniciar el desafío del autenticador seleccionado.');
    } finally {
      setLoginMfaLoading(false);
    }
  };

  const handlePasswordRecovery = async () => {
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      const result = await sendPasswordRecoverySupabase(authEmail);
      setAuthMessage(result.error || 'Si el correo está registrado, Supabase enviará un enlace para recuperar la contraseña. Revisá también la carpeta de spam.');
    } catch (error) {
      setAuthMessage(error instanceof Error
        ? error.message
        : 'No se pudo solicitar la recuperación. Comprobá la conexión e intentá nuevamente.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    const id = `prof-${Date.now()}`;
    onUpdateAccount({
      ...account,
      profiles: [
        ...account.profiles,
        { id, name: newProfileName.trim(), email: account.email },
      ],
      activeProfileId: id,
    });
    setNewProfileName('');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinError('El PIN debe tener exactamente 4 dígitos numéricos.');
      return;
    }
    if (pinDraft !== confirmPinDraft) {
      setPinError('La confirmación no coincide con el nuevo PIN.');
      return;
    }
    setPinError(null);
    const result = await setParentalPinSupabase(pinDraft, currentPinDraft);
    if (result.error) {
      setPinError(result.error);
      return;
    }
    setPinDraft('');
    setCurrentPinDraft('');
    setConfirmPinDraft('');
    onToggleAdultLockSession();
    setPinUpdated(true);
    window.setTimeout(() => setPinUpdated(false), 2500);
  };

  const BackHeader: React.FC<{
    icon: React.ReactNode;
    title: string;
    subtitle: string;
  }> = ({ icon, title, subtitle }) => (
    <div className="mb-6 flex items-center gap-4">
      {subView !== 'menu' && (
        <button
          type="button"
          onClick={() => onChangeSubView('menu')}
          aria-label="Volver a Configuración"
          className="tv-focus flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white hover:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)] shadow-[var(--glow-panel)]">
          {icon}
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
        </div>
      </div>
    </div>
  );

  // 1. PREMIUM SETTINGS HUB
  if (subView === 'menu') {
    const cards: {
      id: SettingsSubView;
      title: string;
      desc: string;
      icon: React.ReactNode;
      group: string;
      detail: string;
      highlighted?: boolean;
    }[] = [
      { id: 'cuentas', title: 'Cuenta y perfiles', desc: 'Identidad, acceso y perfiles personales', icon: <User className="h-5 w-5" />, group: 'Tu espacio', detail: account.signedIn ? 'Cuenta conectada' : 'Modo invitado', highlighted: true },
      { id: 'privacidad', title: 'Seguridad y privacidad', desc: 'Autenticación, MFA y protección parental', icon: <ShieldCheck className="h-5 w-5" />, group: 'Tu espacio', detail: privacy.twoFactorEnabled ? 'Doble factor activado' : 'Protección de cuenta' },
      { id: 'dispositivos', title: 'Dispositivos y datos', desc: 'Sesiones, copias y almacenamiento local', icon: <MonitorSmartphone className="h-5 w-5" />, group: 'Tu espacio', detail: 'Sesiones y respaldo' },
      { id: 'apariencia', title: 'Diseño y apariencia', desc: 'Tema, contraste, tamaño y efectos visuales', icon: <Monitor className="h-5 w-5" />, group: 'Experiencia', detail: appearance.theme === 'oscuro' ? 'Obsidiana Premium' : appearance.theme === 'morado' ? 'Violeta' : 'Azul neón' },
      { id: 'reproduccion', title: 'Experiencia de reproducción', desc: 'Calidad, velocidad, audio y subtítulos', icon: <PlayCircle className="h-5 w-5" />, group: 'Experiencia', detail: 'Preferencias aplicadas al reproductor' },
      { id: 'controles', title: 'Controles y navegación', desc: 'Mando, teclado y comportamiento al seleccionar', icon: <Sliders className="h-5 w-5" />, group: 'Experiencia', detail: 'TV, escritorio y móvil' },
      { id: 'idioma', title: 'Región y horario', desc: 'País, idioma disponible y zona horaria', icon: <Globe className="h-5 w-5" />, group: 'Experiencia', detail: controls.country + ' · ' + controls.timezone },
      { id: 'actualizaciones', title: 'Actualizaciones', desc: 'Versión instalada y estado de la aplicación', icon: <RefreshCw className="h-5 w-5" />, group: 'Sistema', detail: 'Estado de versión' },
      { id: 'acerca', title: 'Acerca de MILTVPLUS', desc: 'Información, capacidades y alcance del producto', icon: <Info className="h-5 w-5" />, group: 'Sistema', detail: 'Información del producto' },
    ];
    const query = settingsQuery.trim().toLocaleLowerCase();
    const filteredCards = cards.filter((card) =>
      !query || [card.title, card.desc, card.group, card.detail].some((value) => value.toLocaleLowerCase().includes(query))
    );
    const groups = ['Tu espacio', 'Experiencia', 'Sistema'];

    return (
      <div className="pb-20 md:pb-8">
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-amber-300/20 bg-[#0b0e14]/95 shadow-[0_24px_80px_rgba(0,0,0,.35)]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full bg-amber-400/[0.09] blur-[90px]" />
            <div className="absolute -bottom-36 -left-20 h-72 w-72 rounded-full bg-slate-400/[0.07] blur-[90px]" />
          </div>

          <div className="border-b border-white/[0.08] px-6 py-7 sm:px-8 sm:py-9">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div>
                <p className="mb-3 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.3em] text-amber-200">
                  <span className="h-px w-6 bg-amber-300/70" /> Centro de control
                </p>
                <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Tu experiencia, a tu manera.</h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Un espacio central para administrar tu cuenta, proteger tus datos y ajustar cómo funciona MILTVPLUS en cada dispositivo.</p>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-amber-200/15 bg-amber-100/[0.04] px-4 py-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/20 bg-amber-300/10">
                  <Settings className="h-5 w-5 text-amber-200" />
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">Edición activa</p>
                  <p className="mt-1 text-xs font-semibold text-amber-100">Obsidiana Premium</p>
                </div>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">Perfil actual</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{account.username || 'Invitado'}</p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">Estado de cuenta</p>
                <p className="mt-1 text-sm font-semibold text-white">{account.signedIn ? 'Sesión activa' : 'Modo invitado'}</p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-black/20 px-4 py-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">Región configurada</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{controls.country}</p>
              </div>
            </div>
          </div>

          <div className="px-6 py-6 sm:px-8 sm:py-8">
            <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Panel de ajustes</h2>
                <p className="mt-1 text-xs text-slate-500">Cada sección controla opciones que se guardan y aplican.</p>
              </div>
              <label className="relative block w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={settingsQuery}
                  onChange={(event) => setSettingsQuery(event.target.value)}
                  placeholder="Buscar una opción..."
                  aria-label="Buscar ajustes"
                  className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-10 pr-4 text-xs text-white outline-none transition placeholder:text-slate-600 focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/10"
                />
              </label>
            </div>

            {groups.map((group) => {
              const groupCards = filteredCards.filter((card) => card.group === group);
              if (groupCards.length === 0) return null;
              return (
                <section key={group} className="mb-7 last:mb-0">
                  <div className="mb-3 flex items-center gap-3">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200/80">{group}</h3>
                    <div className="h-px flex-1 bg-white/[0.07]" />
                    <span className="font-mono text-[10px] text-slate-600">{String(groupCards.length).padStart(2, '0')}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {groupCards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => onChangeSubView(card.id)}
                        className={`group tv-focus relative flex min-h-[142px] flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-amber-200/40 hover:bg-white/[0.04] ${
                          card.highlighted
                            ? 'border-amber-300/25 bg-gradient-to-br from-amber-300/[0.11] to-white/[0.025]'
                            : 'border-white/[0.08] bg-white/[0.025]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                            card.highlighted ? 'border-amber-200/25 bg-amber-300/10 text-amber-200' : 'border-white/10 bg-white/[0.04] text-slate-300'
                          }`}>{card.icon}</div>
                          <ChevronRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-amber-200" />
                        </div>
                        <div className="mt-5">
                          <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                          <p className="mt-1 text-[11px] leading-5 text-slate-400">{card.desc}</p>
                          <p className="mt-3 truncate text-[9px] font-semibold uppercase tracking-[0.13em] text-amber-200/65">{card.detail}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}

            {filteredCards.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-5 py-10 text-center">
                <Search className="mx-auto h-6 w-6 text-slate-600" />
                <p className="mt-3 text-sm font-semibold text-white">No encontramos ese ajuste</p>
                <p className="mt-1 text-xs text-slate-500">Probá con cuenta, seguridad, apariencia, reproducción o región.</p>
                <button type="button" onClick={() => setSettingsQuery('')} className="mt-4 rounded-lg border border-amber-200/20 px-3 py-2 text-xs font-semibold text-amber-100">Limpiar búsqueda</button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (subView === 'reproduccion' || subView === 'dispositivos') {
    return (
      <SettingsExtendedViews
        view={subView}
        isSignedIn={account.signedIn}
        account={account}
        privacy={privacy}
        appearance={appearance}
        controls={controls}
        onUpdateAccount={onUpdateAccount}
        onUpdatePrivacy={onUpdatePrivacy}
        onUpdateAppearance={onUpdateAppearance}
        onUpdateControls={onUpdateControls}
        autoPlayOnSelect={controls.autoPlayOnSelect}
        onAutoPlayChange={(enabled) => onUpdateControls({ ...controls, autoPlayOnSelect: enabled })}
        onBack={() => onChangeSubView('menu')}
      />
    );
  }

  // 2. SUBSCREEN: CUENTAS
  if (subView === 'cuentas') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<User className="h-6 w-6" />}
            title="Cuentas"
            subtitle="Administra tu cuenta y perfiles"
          />

          {/* User Profile Hero Card */}
          <div className="miltv-panel mb-5 flex flex-col items-center gap-5 rounded-2xl p-5 sm:flex-row">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent-cyan)] bg-gradient-to-b from-[var(--accent)]/30 to-[#040B1A] shadow-[var(--glow-active)]">
              <User className="h-12 w-12 text-[var(--accent-cyan)]" />
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="flex-1 space-y-2.5 w-full">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nombre de usuario"
                  className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
                <input
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-xl miltv-active-btn px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Guardar cambios
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-xl border border-[var(--border-subtle)] px-4 py-1.5 text-xs text-slate-300"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center sm:text-left">
                <div className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Usuario: {account.username}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">{account.email}</div>
                {profileStatus && <p role="status" className="mt-2 max-w-xl text-xs text-amber-200">{profileStatus}</p>}
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(account.username);
                    setDraftEmail(account.email);
                    setEditingProfile(true);
                  }}
                  className="tv-focus mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-neon)] bg-white/5 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Editar perfil</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {/* Cuenta en la Nube (Supabase Auth) */}
            <div className="miltv-card rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3.5">
                  <Database className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Sincronización en la Nube (Supabase)
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {account.authUserId
                        ? `Conectado como ${account.email}`
                        : isSupabaseConfigured
                          ? 'Inicia sesión o regístrate para sincronizar favoritos, historial y PIN.'
                          : 'Modo local activo (configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para activar la nube).'}
                    </div>
                  </div>
                </div>
                {!account.authUserId && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthForm((v) => !v);
                      setAuthMessage(null);
                    }}
                    className="tv-focus rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                  >
                    {showAuthForm ? 'Ocultar' : 'Iniciar sesión / Registrarse'}
                  </button>
                )}
              </div>

              {showAuthForm && !account.authUserId && !loginMfaChallenge && (
                <form
                  onSubmit={handleAuthSubmit}
                  className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3"
                >
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthMessage(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        authMode === 'login'
                          ? 'miltv-active-btn text-white'
                          : 'border border-[var(--border-subtle)] text-slate-300'
                      }`}
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthMessage(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        authMode === 'register'
                          ? 'miltv-active-btn text-white'
                          : 'border border-[var(--border-subtle)] text-slate-300'
                      }`}
                    >
                      Crear cuenta
                    </button>
                  </div>

                  {authMode === 'register' && (
                    <input
                      type="text"
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                      placeholder="Nombre de usuario"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Correo electrónico"
                      required
                      className="rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder={authMode === 'login' ? 'Contraseña' : 'Nueva contraseña (mín. 12 caracteres)'}
                      autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                      minLength={authMode === 'register' ? MIN_NEW_PASSWORD_LENGTH : 6}
                      required
                      className="rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {authLoading
                        ? 'Procesando...'
                        : authMode === 'login'
                          ? 'Entrar con Supabase'
                          : 'Registrarme en Supabase'}
                    </button>
                    {authMode === 'login' && (
                      <button type="button" disabled={authLoading || !authEmail.trim()} onClick={() => void handlePasswordRecovery()} className="rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] disabled:opacity-50">
                        {authLoading ? 'Procesando…' : 'Olvidé mi contraseña'}
                      </button>
                    )}
                    {authMessage && (
                      <p role="status" className="w-full text-xs font-medium text-[var(--accent-cyan)]">{authMessage}</p>
                    )}
                  </div>
                </form>
              )}
              {loginMfaChallenge && (
                <form onSubmit={handleVerifyLoginMfa} className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Verificación de inicio de sesión</div>
                  <p className="text-xs text-[var(--text-secondary)]">Ingresá el código temporal del autenticador elegido para completar el acceso.</p>
                  {authMessage && (
                    <p role="status" aria-live="polite" className="rounded-lg border border-[var(--border-neon)]/50 bg-[#071534]/70 px-3 py-2 text-xs text-[var(--text-secondary)]">
                      {authMessage}
                    </p>
                  )}
                  {loginMfaFactors.length > 1 && (
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">Elegir autenticador</span>
                      <select
                        value={loginMfaChallenge.factorId}
                        onChange={(event) => void handleSelectLoginMfaFactor(event.target.value)}
                        disabled={loginMfaLoading}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white disabled:opacity-50"
                      >
                        {loginMfaFactors.map((factor) => (
                          <option key={factor.id} value={factor.id}>{factor.label}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {loginMfaFactors.length === 1 && (
                    <p className="text-xs text-[var(--text-secondary)]">Autenticador: {loginMfaFactors[0].label}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={loginMfaCode} onChange={(event) => setLoginMfaCode(sanitizeDigits(event.target.value, 6))} placeholder="000000" className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-center font-mono text-lg tracking-[0.3em] text-white" />
                    <button type="submit" disabled={loginMfaLoading || loginMfaCode.length !== 6} className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{loginMfaLoading ? 'Verificando…' : 'Confirmar código'}</button>
                  </div>
                </form>
              )}
            </div>

            {/* Cambiar contraseña */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordBox((v) => !v);
                  setPasswordStatus(null);
                }}
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <KeyRound className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Cambiar contraseña
                  </span>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>

              {showPasswordBox && (
                <form
                  onSubmit={handleSavePassword}
                  className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 12 caracteres)"
                      autoComplete="new-password"
                      minLength={MIN_NEW_PASSWORD_LENGTH}
                      required
                      className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                    >
                      Actualizar
                    </button>
                  </div>
                  {passwordStatus && (
                    <p className="text-xs font-medium text-[var(--accent-cyan)]">
                      {passwordStatus}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Administrar perfiles */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() => setShowProfilesBox((v) => !v)}
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Users className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Administrar perfiles
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>
                    {account.profiles.length}{' '}
                    {account.profiles.length === 1 ? 'perfil' : 'perfiles'}
                  </span>
                  <ChevronRight className="h-5 w-5" />
                </div>
              </button>

              {showProfilesBox && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {account.profiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onUpdateAccount({
                            ...account,
                            activeProfileId: p.id,
                            username: p.name,
                          })
                        }
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                          account.activeProfileId === p.id
                            ? 'miltv-active-btn text-white'
                            : 'border border-[var(--border-subtle)] text-slate-300'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleAddProfile} className="flex gap-2">
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Nuevo perfil (ej. Sala TV)"
                      className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                    >
                      Añadir
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Cerrar sesión */}
            <button
              type="button"
              onClick={async () => {
                if (account.signedIn) {
                  try {
                    await signOutSupabase();
                    onUpdateAccount({
                      ...account,
                      authUserId: null,
                      signedIn: false,
                    });
                    setAuthMessage('Sesión cerrada correctamente.');
                    if (isSupabaseConfigured) setShowAuthForm(true);
                    onAuthSessionChanged();
                  } catch {
                    setAuthMessage('No se pudo cerrar la sesión. Inténtalo nuevamente.');
                  }
                } else {
                  // Opening the login form must never simulate an authenticated session.
                  if (isSupabaseConfigured) {
                    setAuthMode('login');
                    setShowAuthForm(true);
                  } else {
                    setAuthMessage('Configura Supabase para iniciar sesión.');
                  }
                }
              }}
              className="tv-focus miltv-card flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left"
            >
              <div className="flex items-center gap-3.5">
                <LogOut className="h-5 w-5 text-[var(--accent-cyan)]" />
                <div>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {account.signedIn ? 'Cerrar sesión' : 'Iniciar sesión nuevamente'}
                  </span>
                  {!account.signedIn && (
                    <p className="text-[11px] text-amber-300">
                      Sesión cerrada. Pulsa para reactivar tu perfil o conectarte con Supabase.
                    </p>
                  )}
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. SUBSCREEN: PRIVACIDAD Y SEGURIDAD
  if (subView === 'privacidad') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<Shield className="h-6 w-6" />}
            title="Privacidad y Seguridad"
            subtitle="Controla tu privacidad y protege tu cuenta"
          />

          <div className="space-y-3">
            <MfaSettingsPanel isSignedIn={account.signedIn} onMfaVerified={onAuthSessionChanged} />

            <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">Dispositivos y sesiones activas</div>
                    <p className="text-xs text-[var(--text-secondary)]">Revisá equipos registrados y cerrá las demás sesiones de tu cuenta.</p>
                  </div>
                </div>
                <button type="button" onClick={() => onChangeSubView('dispositivos')}
                  className="tv-focus rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  Administrar sesiones
                </button>
              </div>
              {!account.signedIn && <p className="mt-2 text-[11px] text-amber-200">Iniciá sesión para consultar y revocar sesiones de tu cuenta.</p>}
            </div>

            <div className="miltv-card rounded-2xl border border-[var(--border-subtle)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Contraseña de la cuenta</div>
                  <p className="text-xs text-[var(--text-secondary)]">Actualizá tu contraseña desde la administración de cuenta.</p>
                </div>
                <button type="button" onClick={() => onChangeSubView('cuentas')}
                  className="tv-focus rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  Administrar cuenta
                </button>
              </div>
            </div>

            {/* Privacidad de datos */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'data' ? null : 'data'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Eye className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Privacidad de datos
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Gestiona el uso de tus datos
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'data' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-black/10 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    En esta versión no se envían métricas de reproducción ni se utiliza analítica publicitaria. El historial y las preferencias se usan para las funciones de la aplicación y pueden gestionarse desde esta sección.
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">Exportación de datos personales</div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Descarga tu perfil, preferencias de privacidad y región, y el historial disponible en este dispositivo.</p>
                    </div>
                    <button type="button" onClick={handleExportPrivacyData}
                      className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                      <Download className="h-3.5 w-3.5" />Exportar mis datos
                    </button>
                  </div>
                  {privacyExportMessage && <p className="text-xs text-[var(--accent-cyan)]" role="status">{privacyExportMessage}</p>}
                  <p className="text-[11px] text-[var(--text-secondary)]">Por seguridad, el archivo excluye contraseñas, tokens de sesión, secretos MFA y PIN parental. Para solicitar la eliminación de la cuenta y sus datos remotos, contactá al administrador del servicio; restablecer datos locales no elimina la cuenta en la nube.</p>
                </div>
              )}
            </div>

            {/* Historial de actividad */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'history' ? null : 'history'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <History className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Historial de actividad
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Revisa tu actividad reciente ({history.length} reproducciones)
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'history' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-2.5">
                  {history.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No hay actividad reciente registrada.
                    </p>
                  ) : (
                    <>
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                        {history.slice(0, 8).map((item, idx) => (
                          <li
                            key={`${item.channelId}-${idx}`}
                            className="flex items-center justify-between text-slate-200"
                          >
                            <span>{item.channelName}</span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {formatTimeInTimeZone(item.watchedAt, controls.timezone)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={onClearHistory}
                        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                      >
                        Limpiar historial
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Bloqueo de contenido (PIN +18) */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'block' ? null : 'block'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Ban className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Bloqueo de contenido
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Protección obligatoria con PIN personal para Zona Privada (+18)
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'block' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="rounded-xl border border-[var(--border-neon)]/50 bg-[#06183b]/50 p-3 text-xs leading-relaxed text-slate-200">
                    <p className="font-bold text-[var(--accent-cyan)]">Protección +18 siempre activa</p>
                    <p className="mt-1">No se puede desactivar. Para entrar, cada cuenta debe crear su propio PIN de cuatro dígitos y confirmarlo; después se solicitará en cada nuevo acceso.</p>
                  </div>
                  <form onSubmit={handleSavePin} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={currentPinDraft}
                        onChange={(e) => {
                          setCurrentPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="PIN actual (si ya existe)"
                        aria-label="PIN parental actual, necesario para cambiarlo"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinDraft}
                        onChange={(e) => {
                          setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="Nuevo PIN (4 dígitos)"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={confirmPinDraft}
                        onChange={(e) => {
                          setConfirmPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="Confirmar nuevo PIN"
                        aria-label="Confirmar nuevo PIN parental"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!account.signedIn || pinDraft.length !== 4 || confirmPinDraft.length !== 4}
                        className="rounded-xl miltv-active-btn px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        {pinUpdated ? 'PIN guardado' : 'Guardar PIN'}
                      </button>
                      {!account.signedIn && (
                        <p className="w-full text-xs text-amber-300">Iniciá sesión para configurar y guardar el PIN parental en tu cuenta.</p>
                      )}
                      {isAdultUnlocked && (
                        <button
                          type="button"
                          onClick={onToggleAdultLockSession}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Bloquear sesión +18</span>
                        </button>
                      )}
                    </div>
                    {pinError && (
                      <p className="text-xs font-medium text-rose-400">{pinError}</p>
                    )}
                    {pinUpdated && (
                      <p className="text-xs font-medium text-emerald-400">
                        PIN de 4 dígitos actualizado y guardado en tu configuración.
                      </p>
                    )}
                  </form>
                </div>
              )}
            </div>

            {/* Datos locales y preferencias */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'localData' ? null : 'localData'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Database className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Datos locales y preferencias
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Gestiona los datos guardados en este dispositivo
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'localData' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-3.5 text-xs space-y-3">
                  <p className="text-[var(--text-secondary)]">
                    Esta acción elimina la configuración y los datos de sesión guardados localmente por MILTVPLUS. No borra los datos de tu cuenta en la nube ni elimina las cachés técnicas del navegador.
                  </p>
                  {!showLocalResetConfirmation ? (
                    <button
                      type="button"
                      onClick={() => setShowLocalResetConfirmation(true)}
                      className="rounded-lg border border-amber-400/50 px-3 py-1.5 font-semibold text-amber-300 hover:bg-amber-500/10"
                    >
                      Restablecer datos locales
                    </button>
                  ) : (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 space-y-2">
                      <p className="text-amber-200">Se perderán las preferencias y datos que solo existan en este dispositivo. Si iniciás sesión, MILTVPLUS volverá a cargar los datos disponibles de tu cuenta.</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocalResetConfirmation(false);
                            onResetLocalData();
                          }}
                          className="rounded-lg miltv-active-btn px-3 py-1.5 font-semibold text-white"
                        >
                          Confirmar restablecimiento
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLocalResetConfirmation(false)}
                          className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-secondary)]"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. SUBSCREEN: APARIENCIA
  if (subView === 'apariencia') {
    const themeOptions: {
      id: AppTheme;
      label: string;
      previewBg: string;
      previewAccent: string;
    }[] = [
      {
        id: 'azul-neon',
        label: 'Azul Neon',
        previewBg: 'linear-gradient(135deg, #040B1A 0%, #0d2b6b 100%)',
        previewAccent: '#00A3FF',
      },
      {
        id: 'morado',
        label: 'Morado',
        previewBg: 'linear-gradient(135deg, #090418 0%, #581c87 100%)',
        previewAccent: '#A855F7',
      },
      {
        id: 'oscuro',
        label: 'Obsidiana Premium',
        previewBg: 'linear-gradient(135deg, #07090e 0%, #451a03 100%)',
        previewAccent: '#F59E0B',
      },
    ];

    const screenModes: { id: ScreenMode; label: string; icon: React.ReactNode }[] = [
      { id: 'auto', label: 'Automático', icon: <Monitor className="h-4 w-4" /> },
      { id: 'light', label: 'Claro', icon: <Sun className="h-4 w-4" /> },
      { id: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4" /> },
    ];

    const fontSizes: { id: FontSizeMode; label: string; sampleClass: string }[] = [
      { id: 'normal', label: 'Normal', sampleClass: 'text-xs' },
      { id: 'large', label: 'Grande', sampleClass: 'text-sm' },
      { id: 'xlarge', label: 'Extra Grande', sampleClass: 'text-base' },
    ];

    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-6">
          <BackHeader
            icon={<Monitor className="h-6 w-6" />}
            title="Apariencia"
            subtitle="Personaliza el diseño de MILTVPLUS"
          />

          {/* Tema de la aplicación */}
          <div>
            <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              Tema de la aplicación
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {themeOptions.map((opt) => {
                const selected = appearance.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ ...appearance, theme: opt.id })}
                    style={{
                      borderColor: selected ? opt.previewAccent : undefined,
                    }}
                    className={`tv-focus relative overflow-hidden rounded-2xl border p-2.5 text-center transition ${
                      selected
                        ? 'miltv-panel'
                        : 'miltv-card opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div
                      style={{ background: opt.previewBg }}
                      className="relative mb-2.5 flex h-16 items-center justify-center rounded-xl border border-white/15"
                    >
                      <div
                        style={{ backgroundColor: opt.previewAccent }}
                        className="h-4 w-16 rounded-full opacity-90"
                      />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#040B1A]">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modo de pantalla */}
          <div>
            <h2 className="mb-2.5 text-sm font-bold text-[var(--text-primary)]">
              Modo de pantalla
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {screenModes.map((mode) => {
                const active = appearance.screenMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ ...appearance, screenMode: mode.id })
                    }
                    className={`tv-focus flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'miltv-active-btn text-white'
                        : 'miltv-card text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    {mode.icon}
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tamaño de fuente */}
          <div>
            <h2 className="mb-2.5 text-sm font-bold text-[var(--text-primary)]">
              Tamaño de fuente
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {fontSizes.map((fs) => {
                const active = appearance.fontSize === fs.id;
                return (
                  <button
                    key={fs.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ ...appearance, fontSize: fs.id })
                    }
                    className={`tv-focus flex items-center justify-center gap-2 rounded-xl py-2.5 font-semibold transition ${
                      fs.sampleClass
                    } ${
                      active
                        ? 'miltv-active-btn text-white'
                        : 'miltv-card text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    <span>Aa {fs.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Efectos visuales */}
          <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Efectos visuales
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Activar animaciones y efectos de brillo neón
              </div>
            </div>
            <ToggleSwitch
              checked={appearance.visualEffects}
              onChange={() =>
                onUpdateAppearance({
                  ...appearance,
                  visualEffects: !appearance.visualEffects,
                })
              }
              label="Efectos visuales"
            />
          </div>
        </div>
      </div>
    );
  }

  // 5. SUBSCREEN: CONTROLES
  if (subView === 'controles') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Sliders className="h-6 w-6" />}
            title="Controles y Preferencias"
            subtitle="Preferencias de mando a distancia y navegación"
          />

          <div className="miltv-card flex items-center justify-between rounded-2xl px-5 py-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Guía de teclado / Control remoto Smart TV
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Navega entre menú y tarjetas con Flechas, Enter y Escape
              </div>
            </div>
            <ToggleSwitch
              checked={controls.remoteNavigationHints}
              onChange={() =>
                onUpdateControls({
                  ...controls,
                  remoteNavigationHints: !controls.remoteNavigationHints,
                })
              }
              label="Navegación control remoto"
            />
          </div>
        </div>
      </div>
    );
  }

  // 6. SUBSCREEN: IDIOMA Y REGIÓN
  if (subView === 'idioma') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Globe className="h-6 w-6" />}
            title="Idioma y Región"
            subtitle="Configura el idioma de la interfaz y la zona horaria"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Idioma
              </label>
              <select
                value={controls.language}
                onChange={(e) =>
                  onUpdateControls({ ...controls, language: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
              >
                <option value="Español">Español</option>
                <option value="English" disabled>English — traducción pendiente</option>
                <option value="Português" disabled>Português — tradução pendiente</option>
              </select>
              <p className="mt-2 text-[11px] leading-relaxed text-amber-200">
                La interfaz completa de esta versión está disponible en español. English y Português aparecen como próximos idiomas, pero todavía no se aplican a todas las pantallas.
              </p>
            </div>

            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Zona horaria
              </label>
              <select
                value={controls.timezone}
                onChange={(e) =>
                  onUpdateControls({ ...controls, timezone: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
              >
                {!TIME_ZONE_OPTIONS.some((option) => option.value === controls.timezone) && (
                  <option value={controls.timezone}>{controls.timezone}</option>
                )}
                {TIME_ZONE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. SUBSCREEN: ACERCA DE
  if (subView === 'acerca') {
    const aboutSections = [
      {
        title: "Identidad y propósito",
        icon: <Info className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "MILTVPLUS es una aplicación de entretenimiento que organiza señales de televisión en vivo, información de películas y series, favoritos, perfiles y herramientas de administración. Su objetivo es reunir la navegación y el acceso a fuentes de contenido en una interfaz única, manteniendo separadas las funciones generales y la Zona Privada.\n\nLa aplicación no es una emisora de televisión ni produce por sí misma las señales de terceros. Cada transmisión depende de su titular, de la autorización de acceso, de la disponibilidad técnica y de las condiciones de uso de la fuente original.",
      },
      {
        title: "Navegación principal",
        icon: <Tv className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La navegación principal divide la experiencia en Inicio, TV en Vivo, Modo Cine, Favoritos, Zona Privada y Configuración. Inicio funciona como acceso rápido a secciones y elementos destacados; TV en Vivo se centra en señales lineales; Modo Cine organiza fichas de películas y series; Favoritos reúne elementos guardados.\n\nLa Zona Privada tiene un acceso separado y protegido por control parental. Configuración concentra la cuenta, privacidad, apariencia, controles, preferencias regionales, reproducción y dispositivos, actualizaciones e información del producto.",
      },
      {
        title: "Directorio de televisión pública",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "TV en Vivo puede consultar directorios comunitarios de listas M3U públicas, incluidos índices mundiales y listas por país o categoría. Esos directorios describen fuentes publicadas por terceros; su cantidad cambia con el tiempo y no significa que cada entrada esté disponible, autorizada en todos los territorios o probada en todos los dispositivos.\n\nLa aplicación debe distinguir entre una entrada encontrada en un directorio y una señal reproducible. Un listado descargado correctamente no certifica que el manifiesto, los segmentos, el audio o los subtítulos puedan cargarse desde el navegador.",
      },
      {
        title: "Países e idiomas de las señales",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El filtro Por País permite recorrer las listas nacionales disponibles y, cuando el directorio informa el país de una señal, agrupar resultados dinámicamente. Los nombres pueden provenir de códigos regionales o de los metadatos que publica la lista, por lo que pueden existir variantes, datos incompletos o canales clasificados como Global.\n\nEl idioma de una transmisión no siempre coincide con el país del emisor. La aplicación muestra los metadatos disponibles, pero no puede garantizar que una señal conserve su idioma, programación o disponibilidad regional en cada momento.",
      },
      {
        title: "Categorías de televisión",
        icon: <Sliders className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Las listas por categoría pueden incluir noticias, deportes, películas, series, entretenimiento, documentales, programación infantil, música, cocina, viajes, ciencia, educación, negocios, clima, televisión clásica y motor. Las categorías se construyen a partir de las etiquetas declaradas por cada fuente.\n\nUna categoría describe el tipo de programación indicado por el directorio; no constituye una revisión editorial del contenido ni una garantía de que todos los canales de esa lista estén transmitiendo en directo.",
      },
      {
        title: "Búsqueda y exploración de canales",
        icon: <Search className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La búsqueda de TV en Vivo permite localizar señales por nombre, país, grupo o descripción dentro de la lista cargada. Los resultados se presentan de forma progresiva para evitar renderizar miles de tarjetas a la vez y facilitar la navegación con pantallas pequeñas o controles remotos.\n\nEl buscador trabaja sobre los datos recibidos. Si una lista externa está caída, incompleta o no se puede descargar, la búsqueda no puede recuperar canales que nunca llegaron al dispositivo.",
      },
      {
        title: "Importación de listas M3U",
        icon: <Database className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "MILTVPLUS permite incorporar una lista M3U mediante una dirección o un archivo compatible. El analizador interpreta entradas EXTINF, nombres, grupos, países, logotipos y direcciones de reproducción, y evita repetir una misma dirección dentro de la lista procesada.\n\nLa importación no convierte una fuente privada en pública ni concede derechos de distribución. Solo deben agregarse listas propias, autorizadas o publicadas legítimamente. Algunas listas contienen cabeceras especiales, restricciones geográficas o direcciones HTTP que los navegadores seguros no pueden utilizar.",
      },
      {
        title: "Fuentes públicas y derechos de contenido",
        icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La prioridad del catálogo público es enlazar señales gratuitas que el emisor o una fuente autorizada permite consultar. La presencia de una dirección en un índice de terceros no demuestra por sí sola que el titular haya autorizado su redistribución, ni que la señal sea gratuita en todos los países.\n\nMILTVPLUS no debe presentar como oficial, libre o legal una fuente cuya procedencia no se haya comprobado. Si el titular cambia la dirección, limita el acceso, retira la emisión o solicita que deje de utilizarse, la entrada debe revisarse y retirarse cuando corresponda.",
      },
      {
        title: "Reproducción de TV en Vivo",
        icon: <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El reproductor utiliza HLS cuando el dispositivo y la señal ofrecen compatibilidad. Para reproducir una emisión, el navegador necesita acceder al manifiesto y a los segmentos de video y audio; también debe poder resolver las solicitudes entre dominios que exige el proveedor.\n\nUna respuesta HTTP correcta del manifiesto no garantiza la reproducción completa. Los bloqueos CORS, los certificados, los geobloqueos, las cabeceras requeridas, las restricciones del emisor, los segmentos vencidos y la conexión del usuario pueden impedir que una señal se vea.",
      },
      {
        title: "Controles del reproductor",
        icon: <Volume2 className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El reproductor incluye reproducción y pausa, volumen, silencio, pantalla completa, selección de calidad cuando el flujo publica niveles, pistas de audio y subtítulos cuando existen, cambio de servidor si se configuraron alternativas y navegación entre canales.\n\nLos controles dependientes de la fuente solo se habilitan cuando esa fuente entrega los datos necesarios. Por ejemplo, no se puede elegir una pista de subtítulos que el emisor no publica, ni forzar una resolución que no exista en el manifiesto HLS.",
      },
      {
        title: "Preferencias de reproducción",
        icon: <Settings className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "En Configuración se pueden guardar preferencias de calidad, subtítulos, idioma de audio, velocidad y reproducción automática. La calidad automática deja que HLS seleccione un nivel; las opciones manuales eligen un nivel disponible que no supere la resolución solicitada.\n\nLa velocidad, el idioma y los subtítulos dependen de las capacidades del flujo y del dispositivo. Guardar una preferencia no crea una pista de audio, no añade subtítulos y no aumenta la calidad original de una señal.",
      },
      {
        title: "Favoritos",
        icon: <Star className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Los favoritos permiten conservar accesos rápidos a canales y elementos del catálogo. La selección se identifica por el elemento guardado y se puede quitar desde la tarjeta o desde la sección Favoritos. Cuando el usuario inicia sesión y la sincronización está disponible, la aplicación puede mantener esos datos asociados a su cuenta.\n\nUn favorito guarda una referencia al elemento, no una copia del video ni una garantía de que su fuente seguirá activa. Si el proveedor cambia la dirección o retira la emisión, el elemento guardado puede requerir actualización.",
      },
      {
        title: "Historial de reproducción",
        icon: <History className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El historial registra los elementos que el usuario selecciona para reproducir, junto con su nombre, identificador, dirección disponible y fecha. Desde Privacidad se puede consultar la actividad reciente y borrar el historial guardado.\n\nEl registro de una selección no equivale a confirmar que el video llegó a reproducirse correctamente durante un tiempo determinado. La aplicación debe diferenciar entre iniciar un intento de reproducción y confirmar que el reproductor recibió contenido.",
      },
      {
        title: "Modo Cine: catálogo informativo",
        icon: <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Modo Cine consulta un catálogo de metadatos para presentar películas y series con título, póster, sinopsis, año, géneros, valoración, reparto y otros datos cuando el proveedor los publica. Las estanterías pueden incluir tendencias, popularidad, títulos mejor valorados, películas en cartelera, próximos estrenos y series en emisión.\n\nEl catálogo es informativo. Una ficha, un póster, una valoración o un tráiler no significan que exista una fuente de película o episodio reproducible dentro de MILTVPLUS.",
      },
      {
        title: "Películas, series y disponibilidad de video",
        icon: <Tv className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Las fichas de películas y series describen obras y temporadas, pero la reproducción requiere una fuente audiovisual independiente y autorizada. La aplicación no debe mostrar una película como disponible para ver si solo posee los datos descriptivos del catálogo.\n\nCuando no hay una fuente de video habilitada, la interfaz debe indicarlo claramente y no simular un botón de reproducción funcional. La disponibilidad de contenido depende de acuerdos, licencias, región y de los servicios que el titular permita integrar.",
      },
      {
        title: "Zona Privada +18",
        icon: <Lock className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Zona Privada es un espacio separado de la navegación general para contenido destinado exclusivamente a personas adultas. La entrada se controla mediante un PIN parental y la sesión de acceso se bloquea al cerrar sesión o cambiar de usuario.\n\nLa protección de MILTVPLUS es un control interno de la aplicación. No reemplaza los controles parentales del dispositivo, la supervisión de responsables ni las obligaciones legales sobre clasificación por edades. El catálogo +18 también necesita fuentes legítimas y autorizadas; la puerta de acceso no crea contenido.",
      },
      {
        title: "PIN y protección parental",
        icon: <KeyRound className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El PIN parental se configura y verifica mediante operaciones protegidas del servidor. La aplicación no debe revelar, imprimir ni almacenar el PIN en texto claro. Los intentos incorrectos pueden activar un período de bloqueo para reducir intentos repetidos.\n\nPara desactivar la protección se solicita el PIN actual y se valida la operación en el servidor. Si la cuenta no tiene la sesión necesaria o el servicio no responde, el cambio debe rechazarse y la protección debe permanecer activa.",
      },
      {
        title: "Cuentas y perfiles",
        icon: <Users className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La sección Cuentas permite iniciar sesión o registrarse cuando la autenticación está configurada, actualizar datos básicos, cambiar la contraseña y administrar perfiles locales. Un perfil ayuda a organizar el uso dentro de la aplicación, pero no equivale automáticamente a una cuenta independiente con credenciales y permisos propios.\n\nLa sincronización entre dispositivos depende de iniciar sesión y de que el servicio de cuenta esté disponible. Los cambios locales pueden permanecer en el dispositivo cuando no existe una sesión autenticada, y no deben presentarse como sincronizados hasta recibir confirmación.",
      },
      {
        title: "Privacidad y datos locales",
        icon: <Eye className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Privacidad reúne opciones relacionadas con la actividad reciente, el control de acceso a contenido y los datos almacenados en el dispositivo. El usuario puede borrar el historial y limpiar las cachés de la aplicación desde las opciones correspondientes.\n\nLa limpieza de caché no debe confundirse con la eliminación de una cuenta, la revocación de sesiones remotas ni la supresión de datos que un proveedor externo conserva. Cada acción debe explicar qué datos afecta y qué datos quedan fuera de su alcance.",
      },
      {
        title: "Apariencia y accesibilidad",
        icon: <Sun className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Apariencia permite seleccionar los temas visuales disponibles, el modo claro u oscuro, el tamaño de texto y los efectos visuales. Estos ajustes se guardan como preferencias de la aplicación y modifican la presentación de los componentes compatibles.\n\nLa navegación conserva la identidad oscura de MILTVPLUS y sus acentos luminosos. El tamaño de texto y el modo de pantalla pueden variar según la plataforma, el navegador y las reglas de accesibilidad del sistema operativo.",
      },
      {
        title: "Idioma, país y zona horaria",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La sección regional guarda el idioma preferido, el país principal y la zona horaria elegida. La zona horaria seleccionada se utiliza al mostrar las horas del historial. El país activo se elige desde «Elegí país» en TV en Vivo y se aplica a las secciones de contenido compatibles.\n\nEn esta versión, la interfaz completa todavía se presenta en español; cambiar el campo de idioma no significa que todas las pantallas, mensajes y catálogos estén traducidos. Esa preferencia no debe anunciarse como una traducción integral hasta que exista una localización verificada.",
      },
      {
        title: "Dispositivos registrados",
        icon: <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La sección de dispositivos muestra los equipos que se registraron al iniciar sesión, su plataforma, última actividad y si corresponde al equipo actual. El usuario puede quitar un registro de la lista cuando la operación está disponible.\n\nQuitar un registro no cierra por sí solo la sesión que permanece abierta en otro dispositivo ni revoca tokens de acceso. La revocación remota requiere una operación específica de sesiones y debe confirmarse antes de anunciarse como disponible.",
      },
      {
        title: "Almacenamiento y caché",
        icon: <Database className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La aplicación puede consultar la cuota de almacenamiento del navegador cuando la plataforma ofrece esa API, solicitar almacenamiento persistente y borrar las cachés propias de la PWA. La medición es una estimación del navegador y puede incluir recursos compartidos o datos que no pertenecen exclusivamente a MILTVPLUS.\n\nLa limpieza de caché puede provocar que imágenes, listas y recursos se descarguen nuevamente. No debe eliminar las credenciales de la cuenta ni datos ajenos a las cachés identificadas de la aplicación.",
      },
      {
        title: "Actualizaciones de la aplicación",
        icon: <RefreshCw className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La pantalla Actualizaciones consulta la versión publicada, muestra el tipo de cambio, el resumen, la fecha y las notas de versión. En la web instalable, el navegador descarga los nuevos recursos mediante el Service Worker y la activación de una versión pendiente requiere el consentimiento del usuario cuando el mecanismo de actualización está disponible.\n\nLa actualización de una PWA no instala automáticamente una APK Android. Android necesita un paquete firmado, una versión compatible y un canal de distribución válido. Un APK de depuración sirve para pruebas y no debe ofrecerse como instalador de actualización para usuarios finales.",
      },
      {
        title: "Compatibilidad y plataformas",
        icon: <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La aplicación web puede utilizarse en navegadores compatibles y puede instalarse como PWA cuando el navegador y el sistema lo permiten. Android dispone de un proyecto basado en Capacitor, pero cada versión distribuible necesita compilación, firma y pruebas en equipos reales.\n\nWindows puede ejecutar la PWA en navegadores compatibles. Samsung Tizen y LG webOS requieren adaptación y validación específicas; no se consideran plataformas certificadas solo porque la página web se abra en un navegador. La compatibilidad real se comunica por dispositivo y versión probada.",
      },
      {
        title: "Estado del servicio y límites conocidos",
        icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La disponibilidad de los catálogos, señales y funciones depende de servicios externos, conectividad, permisos y compatibilidad del dispositivo. Las fuentes públicas pueden cambiar sin aviso, bloquear determinadas regiones o dejar de emitir; por eso el estado de cada señal debe comprobarse y no inferirse del tamaño de la lista.\n\nMILTVPLUS debe informar de forma visible cuando una función esté en desarrollo, dependa de un proveedor o no esté disponible. La aplicación no debe mostrar contenido ficticio, atribuir licencias inexistentes ni presentar como finalizada una función que no haya superado pruebas reales.",
      }
    ];

    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <BackHeader
            icon={<Info className="h-6 w-6" />}
            title="Acerca de MILTVPLUS"
            subtitle="27 temas detallados sobre funciones, contenido, seguridad y límites reales"
          />

          <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/70 p-5 space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#071a42] text-[var(--accent-cyan)] shadow-[var(--glow-active)]">
                <Tv className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-wide text-white">MILTVPLUS</h2>
                <p className="text-xs text-[var(--text-secondary)]">Entretenimiento, televisión y control en una sola aplicación</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Una experiencia multiplataforma en evolución, con TV en Vivo, Modo Cine, Zona Privada, perfiles, favoritos y herramientas para administrar la reproducción y el dispositivo.
            </p>
          </div>

          <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/55 p-4">
            <div className="flex items-center gap-3">
              <RefreshCw className="h-5 w-5 text-[var(--accent-cyan)]" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-primary)]">Versión de la aplicación</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {appVersionInfo
                    ? `MILTVPLUS ${appVersionInfo.version} · compilación ${appVersionInfo.buildDate}`
                    : 'La información de versión se actualizará cuando el servicio responda.'}
                </p>
              </div>
            </div>
            {appVersionInfo?.releaseNotes?.length ? (
              <details className="group mt-3 border-t border-[var(--border-subtle)] pt-3">
                <summary className="tv-focus flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[var(--accent-cyan)]">
                  Ver novedades de esta versión
                  <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
                </summary>
                <ul className="mt-3 space-y-2 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {appVersionInfo.releaseNotes.map((note) => <li key={note} className="list-disc">{note}</li>)}
                </ul>
              </details>
            ) : null}
          </div>

          <div className="space-y-3">
            {aboutSections.map((section) => (
              <details key={section.title} className="miltv-card group rounded-2xl border border-[var(--border-neon)]/55 p-4 open:border-[var(--accent-cyan)]/80 open:shadow-[var(--glow-active)]">
                <summary className="tv-focus flex cursor-pointer list-none items-center gap-3 rounded-lg text-left [&::-webkit-details-marker]:hidden">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#071a42]">
                    {section.icon}
                  </span>
                  <span className="flex-1 font-display text-sm font-bold text-[var(--text-primary)]">{section.title}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--accent-cyan)] transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-4 whitespace-pre-line border-t border-[var(--border-subtle)] pt-4 pl-[52px] text-xs leading-6 text-[var(--text-secondary)]">
                  {section.body}
                </p>
              </details>
            ))}
          </div>

          <p className="text-center text-[10px] leading-relaxed text-[var(--text-secondary)]">
            Las funciones y compatibilidades pueden variar según la versión instalada, el dispositivo, la conexión y las fuentes de contenido disponibles.
          </p>
        </div>
      </div>
    );
  }

  // SUBSCREEN: ACTUALIZACIONES
  return (
    <div className="pb-20 md:pb-6">
      <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
        <BackHeader
          icon={<RefreshCw className="h-6 w-6" />}
          title="Actualizaciones"
          subtitle="Versiones verificadas, cambios y consentimiento de instalación"
        />
        <SettingsUpdatesView />
      </div>
    </div>
  );
};
