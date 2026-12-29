import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CheckCircle2, CircleAlert, LogOut, Plus, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './admin.css'

type Provider = {
  id: string
  provider_name: string
  base_url: string
  auth_method: string
  license_reference: string | null
  license_verified_at: string | null
  is_enabled: boolean
  created_at: string
  updated_at: string
}

type AdminResponse = { sources: Provider[] }
type ApiError = Error & { context?: Response }

function errorLabel(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Ocurrió un error inesperado.'
}

async function responseError(error: unknown): Promise<string> {
  const context = (error as ApiError | null)?.context
  if (context instanceof Response) {
    try {
      const payload = await context.clone().json() as { error?: string }
      switch (payload.error) {
        case 'administrator_role_required':
          return 'La cuenta inició sesión, pero todavía no tiene el rol administrativo autorizado.'
        case 'invalid_or_expired_session':
        case 'authentication_required':
          return 'La sesión expiró. Volvé a iniciar sesión.'
        case 'admin_backend_not_configured':
          return 'El backend administrativo necesita configuración del servidor.'
        case 'provider_already_registered':
          return 'Ese proveedor ya está registrado.'
        case 'license_reference_required':
          return 'Falta la referencia de los derechos de distribución.'
        case 'provider_url_must_be_https_without_credentials_or_query':
          return 'La dirección debe ser HTTPS y no puede incluir credenciales ni parámetros.'
        default:
          return payload.error ?? errorLabel(error)
      }
    } catch {
      return errorLabel(error)
    }
  }
  return errorLabel(error)
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [providerName, setProviderName] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [licenseReference, setLicenseReference] = useState('')
  const [providers, setProviders] = useState<Provider[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState<'success' | 'error' | 'info'>('info')

  async function loadProviders() {
    if (!supabase) {
      setMessage('No está configurada la conexión con Supabase.')
      setMessageKind('error')
      return
    }
    const { data, error } = await supabase.functions.invoke<AdminResponse>('admin-content', {
      body: { action: 'source.list' },
    })
    if (error) throw new Error(await responseError(error))
    setProviders(data?.sources ?? [])
  }

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    void client.auth.getSession().then(async ({ data, error }) => {
      if (!active) return
      if (error) {
        setMessage(error.message)
        setMessageKind('error')
        return
      }
      if (data.session) {
        try {
          setBusy(true)
          await loadProviders()
          if (active) {
            setSession(data.session)
            setAuthorized(true)
          }
        } catch (cause) {
          if (active) {
            setSession(null)
            setAuthorized(false)
            await client.auth.signOut()
            setMessage(await responseError(cause))
            setMessageKind('error')
          }
        } finally {
          if (active) setBusy(false)
        }
      } else {
        setSession(null)
      }
    })
    const { data: authListener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      if (!nextSession) {
        setProviders([])
        setAuthorized(false)
      }
    })
    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error
      await loadProviders()
      setSession(data.session)
      setAuthorized(true)
      setMessage('Acceso administrativo verificado.')
      setMessageKind('success')
      setPassword('')
    } catch (cause) {
      setSession(null)
      setAuthorized(false)
      await supabase.auth.signOut()
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function registerProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await supabase.functions.invoke('admin-content', {
        body: {
          action: 'source.register',
          providerName: providerName.trim(),
          baseUrl: baseUrl.trim(),
          licenseReference: licenseReference.trim(),
        },
      })
      if (error) throw error
      setProviderName('')
      setBaseUrl('')
      setLicenseReference('')
      await loadProviders()
      setMessage(data?.message ?? 'Proveedor registrado y dejado deshabilitado para revisión.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function refresh() {
    if (busy) return
    setBusy(true)
    try {
      await loadProviders()
      setMessage('Listado actualizado.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.auth.signOut()
    setSession(null)
    setAuthorized(false)
    setProviders([])
    setBusy(false)
    setMessage(error ? error.message : 'Sesión cerrada.')
    setMessageKind(error ? 'error' : 'info')
  }

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <a className="admin-back" href="/"><ArrowLeft size={17} /> MILTVPLUS</a>
        <span className="admin-lock"><ShieldCheck size={15} /> PANEL PRIVADO</span>
      </header>
      <section className="admin-content">
        <div className="admin-kicker">MILTVPLUS · CONTROL CENTRAL</div>
        <h1>Administración de proveedores</h1>
        <p className="admin-intro">Gestión privada de fuentes autorizadas. El catálogo público y las credenciales de reproducción permanecen separados.</p>

        {!supabase ? (
          <div className="admin-alert error"><CircleAlert size={18} /> Configurá la conexión de Supabase para acceder al panel.</div>
        ) : !session || !authorized ? (
          <form className="admin-card login-card" onSubmit={signIn}>
            <div className="admin-card-heading"><ShieldCheck size={20} /><div><h2>Acceso autorizado</h2><p>Ingresá con una cuenta que tenga el rol administrativo asignado desde el servidor.</p></div></div>
            <label htmlFor="admin-email">Correo electrónico</label>
            <input id="admin-email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required />
            <label htmlFor="admin-password">Contraseña</label>
            <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />
            <button className="admin-primary" type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Ingresar al panel'}</button>
            <p className="admin-footnote"><ShieldX size={14} /> No hay registro público. El administrador debe ser autorizado previamente.</p>
          </form>
        ) : (
          <div className="admin-workspace">
            <div className="admin-session">
              <div><span className="admin-status-dot" /> SESIÓN ADMINISTRATIVA</div>
              <span>{session.user.email}</span>
              <button type="button" onClick={() => void signOut()} disabled={busy}><LogOut size={15} /> Salir</button>
            </div>
            <div className="admin-grid">
              <form className="admin-card" onSubmit={registerProvider}>
                <div className="admin-card-heading"><Plus size={20} /><div><h2>Registrar proveedor</h2><p>El alta queda deshabilitada hasta revisar los derechos de distribución.</p></div></div>
                <label htmlFor="provider-name">Nombre del proveedor</label>
                <input id="provider-name" value={providerName} onChange={event => setProviderName(event.target.value)} minLength={2} maxLength={120} required />
                <label htmlFor="provider-url">Dirección base HTTPS</label>
                <input id="provider-url" type="url" value={baseUrl} onChange={event => setBaseUrl(event.target.value)} placeholder="https://proveedor.example" maxLength={500} required />
                <label htmlFor="provider-license">Referencia de licencia o autorización</label>
                <textarea id="provider-license" value={licenseReference} onChange={event => setLicenseReference(event.target.value)} minLength={3} maxLength={300} rows={3} required />
                <button className="admin-primary" type="submit" disabled={busy}>{busy ? 'Procesando…' : 'Registrar como pendiente'}</button>
              </form>
              <section className="admin-card providers-card">
                <div className="admin-card-heading"><ShieldCheck size={20} /><div><h2>Proveedores registrados</h2><p>{providers.length} fuentes en el registro privado.</p></div><button className="admin-icon-button" type="button" onClick={() => void refresh()} disabled={busy} aria-label="Actualizar proveedores"><RefreshCw size={17} /></button></div>
                {providers.length === 0 ? (
                  <div className="admin-empty"><CircleAlert size={22} /><strong>No hay proveedores registrados</strong><span>Las fuentes autorizadas aparecerán aquí después de su alta.</span></div>
                ) : (
                  <div className="provider-list">
                    {providers.map(provider => (
                      <article className="provider-row" key={provider.id}>
                        <div className="provider-heading"><strong>{provider.provider_name}</strong><span className={provider.is_enabled && provider.license_verified_at ? 'provider-state active' : 'provider-state pending'}>{provider.is_enabled && provider.license_verified_at ? 'Verificado' : 'Pendiente'}</span></div>
                        <span className="provider-url">{provider.base_url}</span>
                        <span className="provider-license">Referencia: {provider.license_reference ?? 'Sin referencia'}</span>
                        <span className="provider-date">Alta: {new Date(provider.created_at).toLocaleString()}</span>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
        {message && <div className={'admin-alert ' + messageKind} role="status">{messageKind === 'success' ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}{message}</div>}
        <div className="admin-security-note">La API vuelve a comprobar el JWT y el rol administrativo en cada operación. El panel no recibe ni almacena claves secretas de proveedores.</div>
      </section>
    </main>
  )
}
