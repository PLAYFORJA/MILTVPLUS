import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, AlertCircle, ArrowLeft, CheckCircle2, Clock3, Database, LoaderCircle, LogOut, Plus, RefreshCw, ShieldCheck, ShieldX, Workflow } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './admin.css'

type SyncStatus = 'pending' | 'running' | 'success' | 'error' | null
type Source = {
  id: string
  provider_name: string
  base_url: string
  license_reference: string | null
  license_verified_at: string | null
  is_enabled: boolean
  created_at: string
  playlist_path: string | null
  epg_path: string | null
  last_sync_status: SyncStatus
  last_sync_at: string | null
  next_sync_at: string | null
  last_sync_error: string | null
  last_sync_counts: { added?: number; updated?: number; removed?: number; programs?: number; channels?: number } | null
}
type AdminMessage = { type: 'success' | 'error' | 'info'; text: string }
type ApiError = Error & { context?: Response }

function responseError(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}
async function readResponseError(error: unknown): Promise<string> {
  const context = (error as ApiError | null)?.context
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: string }
      const messages: Record<string, string> = {
        administrator_role_required: 'La cuenta no tiene el rol administrativo autorizado.',
        invalid_or_expired_session: 'La sesión expiró. Iniciá sesión nuevamente.',
        authentication_required: 'Iniciá sesión para continuar.',
        admin_backend_not_configured: 'El backend administrativo necesita configuración.',
        provider_already_registered: 'Ese proveedor ya está registrado.',
        provider_url_must_be_https_without_credentials_or_query: 'La dirección base debe ser HTTPS, sin credenciales ni parámetros.',
        playlist_path_invalid: 'La ruta de la lista no es válida. Usá una URL HTTPS pública, sin usuario, contraseña ni parámetros.',
        epg_path_invalid: 'La ruta XMLTV no es válida o no pertenece al mismo dominio.',
        distribution_rights_confirmation_required: 'Debés confirmar que tenés derechos para distribuir esta señal.',
        license_reference_required: 'Falta la referencia que acredita los derechos de distribución.',
      }
      return body.error ? messages[body.error] ?? body.error : responseError(error)
    } catch { return responseError(error) }
  }
  return responseError(error)
}
function parsePublicFeed(value: string): { baseUrl: string; path: string; origin: string } {
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new Error('La fuente debe ser HTTPS y no puede incluir usuario, contraseña, parámetros ni fragmentos.')
  }
  const path = url.pathname.replace(/^\/+/, '')
  if (!path || path.split('/').some(part => part === '..' || part === '.')) throw new Error('La dirección no contiene una ruta de lista válida.')
  return { baseUrl: url.origin + '/', path, origin: url.origin }
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [providerName, setProviderName] = useState('')
  const [playlistUrl, setPlaylistUrl] = useState('')
  const [epgUrl, setEpgUrl] = useState('')
  const [licenseReference, setLicenseReference] = useState('')
  const [rightsConfirmed, setRightsConfirmed] = useState(false)
  const [sources, setSources] = useState<Source[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<AdminMessage | null>(null)

  const loadSources = useCallback(async () => {
    if (!supabase) throw new Error('No está configurada la conexión con Supabase.')
    const { data, error } = await supabase.functions.invoke<{ sources: Source[] }>('admin-content', { body: { action: 'source.list' } })
    if (error) throw new Error(await readResponseError(error))
    setSources(data?.sources ?? [])
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    void client.auth.getSession().then(async ({ data, error }) => {
      if (!active) return
      if (error) { setMessage({ type: 'error', text: error.message }); return }
      if (!data.session) return
      try {
        const { data: response, error: accessError } = await client.functions.invoke<{ sources: Source[] }>('admin-content', { body: { action: 'source.list' } })
        if (accessError) throw new Error(await readResponseError(accessError))
        if (!active) return
        setSources(response?.sources ?? [])
        setSession(data.session)
        setAuthorized(true)
      } catch (cause) {
        if (!active) return
        await client.auth.signOut()
        setMessage({ type: 'error', text: await readResponseError(cause) })
      }
    })
    const { data: listener } = client.auth.onAuthStateChange((_event, next) => {
      if (!active) return
      setSession(next)
      if (!next) { setAuthorized(false); setSources([]) }
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!authorized) return
    const timer = window.setInterval(() => { void loadSources().catch(() => undefined) }, 60_000)
    return () => window.clearInterval(timer)
  }, [authorized, loadSources])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true); setMessage(null)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error
      await loadSources()
      setSession(data.session); setAuthorized(true); setPassword('')
      setMessage({ type: 'success', text: 'Acceso verificado por el servidor.' })
    } catch (cause) {
      await supabase.auth.signOut()
      setSession(null); setAuthorized(false)
      setMessage({ type: 'error', text: await readResponseError(cause) })
    } finally { setBusy(false) }
  }

  async function registerSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true); setMessage(null)
    try {
      const playlist = parsePublicFeed(playlistUrl)
      let epgPath: string | null = null
      if (epgUrl.trim()) {
        const epg = parsePublicFeed(epgUrl)
        if (epg.origin !== playlist.origin) throw new Error('La guía XMLTV debe estar en el mismo dominio HTTPS que la lista.')
        epgPath = epg.path
      }
      const { data, error } = await supabase.functions.invoke<{ message?: string; sourceId: string }>('admin-content', {
        body: {
          action: 'source.register',
          providerName: providerName.trim(),
          baseUrl: playlist.baseUrl,
          playlistPath: playlist.path,
          epgPath,
          licenseReference: licenseReference.trim(),
          confirmDistributionRights: rightsConfirmed,
        },
      })
      if (error) throw new Error(await readResponseError(error))
      setProviderName(''); setPlaylistUrl(''); setEpgUrl(''); setLicenseReference(''); setRightsConfirmed(false)
      await loadSources()
      setMessage({ type: 'success', text: data?.message ?? 'Fuente registrada. La sincronización automática quedó programada.' })
    } catch (cause) { setMessage({ type: 'error', text: await readResponseError(cause) }) }
    finally { setBusy(false) }
  }

  async function refresh() {
    if (busy) return
    setBusy(true); setMessage(null)
    try { await loadSources(); setMessage({ type: 'success', text: 'Estado de sincronización actualizado.' }) }
    catch (cause) { setMessage({ type: 'error', text: await readResponseError(cause) }) }
    finally { setBusy(false) }
  }

  async function signOut() {
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.auth.signOut()
    setSession(null); setAuthorized(false); setSources([]); setBusy(false)
    setMessage({ type: error ? 'error' : 'info', text: error?.message ?? 'Sesión cerrada.' })
  }

  const verified = sources.filter(source => source.is_enabled && source.license_verified_at)
  const channelTotal = verified.reduce((sum, source) => sum + (source.last_sync_counts?.channels ?? 0), 0)

  return <main className="admin-shell">
    <aside className="admin-rail">
      <a href="/" className="admin-brand"><span className="admin-anvil">M</span><span>MILTV<em>PLUS</em></span></a>
      <span className="admin-rail-caption">CENTRO DE CONTROL</span>
      <div className="admin-rail-active"><Database size={17}/> Biblioteca central</div>
      <div className="admin-rail-note"><span/> SISTEMA PRIVADO</div>
      <a href="/" className="admin-rail-back"><ArrowLeft size={15}/> Volver a la aplicación</a>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="admin-overline">MILTVPLUS / ADMINISTRACIÓN</span><h1>Centro de contenido</h1></div><div className="admin-top-actions"><span className="admin-private-tag"><ShieldCheck size={14}/> ENTORNO PROTEGIDO</span>{session&&<button className="admin-signout" onClick={()=>void signOut()} disabled={busy}><LogOut size={15}/> Salir</button>}</div></header>
      {!supabase ? <div className="admin-alert error"><ShieldX size={18}/> La conexión con Supabase no está configurada.</div>
      : !session || !authorized ? <form className="admin-login" onSubmit={signIn}>
        <span className="admin-overline">AUTENTICACIÓN</span><ShieldCheck size={27}/><h2>Acceso de administrador</h2><p>Ingresá con una cuenta que tenga el rol administrativo asignado desde el servidor.</p>
        <label htmlFor="admin-email">Correo electrónico</label><input id="admin-email" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/>
        <label htmlFor="admin-password">Contraseña</label><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/>
        <button className="admin-primary" type="submit" disabled={busy}>{busy?<LoaderCircle className="spin" size={16}/>:<ShieldCheck size={16}/>} Ingresar</button>
      </form> : <div className="admin-dashboard">
        <section className="admin-intro-row"><div><h2>Una sola biblioteca. Sin listas duplicadas.</h2><p>Registrá cada fuente autorizada una sola vez. MILTVPLUS descarga, clasifica, deduplica y actualiza los canales, emisoras y programación en el catálogo central.</p></div><button className="admin-refresh" onClick={()=>void refresh()} disabled={busy}><RefreshCw className={busy?'spin':''} size={15}/> Actualizar estado</button></section>
        <div className="admin-metrics">
          <article><span>PROVEEDORES REGISTRADOS</span><strong>{sources.length.toString().padStart(2,'0')}</strong><small>Fuentes declaradas</small></article>
          <article><span>FUENTES AUTORIZADAS</span><strong>{verified.length.toString().padStart(2,'0')}</strong><small>Derechos confirmados</small></article>
          <article><span>SEÑALES DETECTADAS</span><strong>{channelTotal.toString().padStart(2,'0')}</strong><small>Último resultado sincronizado</small></article>
          <article><span>ACTUALIZACIÓN</span><strong>06<span>H</span></strong><small>Frecuencia automática</small></article>
        </div>

        <section className="admin-card">
          <div className="admin-section-head"><div className="admin-section-icon"><Plus size={19}/></div><div><span className="admin-overline">CONFIGURACIÓN ÚNICA</span><h2>Registrar fuente autorizada</h2><p>Se configura una vez. No hay que volver a cargar listas cada vez que cambian.</p></div></div>
          <form className="admin-source-form" onSubmit={registerSource}>
            <div className="admin-form-grid">
              <label>Nombre del proveedor<input value={providerName} onChange={e=>setProviderName(e.target.value)} placeholder="Nombre de la fuente" minLength={2} maxLength={120} required/></label>
              <label>URL pública de lista M3U<input type="url" value={playlistUrl} onChange={e=>setPlaylistUrl(e.target.value)} placeholder="https://dominio-autorizado.com/playlist.m3u" required/></label>
              <label>URL XMLTV / EPG <span>OPCIONAL</span><input type="url" value={epgUrl} onChange={e=>setEpgUrl(e.target.value)} placeholder="https://dominio-autorizado.com/guide.xml"/></label>
              <label>Referencia contractual o autorización<input value={licenseReference} onChange={e=>setLicenseReference(e.target.value)} placeholder="Contrato, licencia o permiso" minLength={3} maxLength={300} required/></label>
            </div>
            <label className="admin-rights-check"><input type="checkbox" checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)} required/><span>Confirmo que MILTVPLUS cuenta con autorización para distribuir el contenido de esta fuente y que la referencia indicada acredita esos derechos.</span></label>
            <div className="admin-form-footer"><p><ShieldCheck size={15}/> Las listas y streams con credenciales embebidas o fuentes HTTP no seguras se rechazan. La sincronización solo opera sobre dominios HTTPS autorizados.</p><button className="admin-primary" type="submit" disabled={busy||!rightsConfirmed}>{busy?<LoaderCircle className="spin" size={16}/>:<Workflow size={16}/>} Registrar y activar sincronización</button></div>
          </form>
        </section>

        <section className="admin-card">
          <div className="admin-section-head"><div className="admin-section-icon"><Activity size={19}/></div><div><span className="admin-overline">ESTADO DEL SISTEMA</span><h2>Fuentes y sincronización</h2><p>El estado se actualiza automáticamente. Las señales se ordenan en TV en Vivo, Radios y Música.</p></div></div>
          {sources.length===0 ? <div className="admin-empty"><Database size={28}/><strong>No hay fuentes registradas</strong><span>El catálogo central está vacío hasta que se vincule un proveedor con derechos de distribución.</span></div> :
            <div className="admin-source-list">{sources.map(source=><article className="admin-source-row" key={source.id}>
              <div className="admin-source-title"><div><strong>{source.provider_name}</strong><span>{source.base_url}</span></div><span className={'sync-badge sync-'+(source.last_sync_status??'pending')}>{source.last_sync_status==='success'?'Sincronizado':source.last_sync_status==='running'?'En proceso':source.last_sync_status==='error'?'Error':'En espera'}</span></div>
              <div className="admin-source-meta"><span><ShieldCheck size={13}/> {source.license_verified_at?'Derechos verificados':'Pendiente de verificar'}</span><span><Clock3 size={13}/> Última sincronización: {source.last_sync_at?new Date(source.last_sync_at).toLocaleString('es-AR'):'Todavía no ejecutada'}</span><span><Activity size={13}/> Próxima: {source.next_sync_at?new Date(source.next_sync_at).toLocaleString('es-AR'):'Al programarse'}</span></div>
              {source.last_sync_counts&&<div className="admin-sync-counts"><strong>{source.last_sync_counts.channels??0} señales</strong><span>{source.last_sync_counts.added??0} nuevas</span><span>{source.last_sync_counts.updated??0} actualizadas</span><span>{source.last_sync_counts.removed??0} retiradas</span><span>{source.last_sync_counts.programs??0} programas EPG</span></div>}
              {source.last_sync_error&&<p className="admin-sync-error"><AlertCircle size={14}/>{source.last_sync_error}</p>}
            </article>)}</div>}
        </section>
        <div className="admin-automation-note"><CheckCircle2 size={18}/><div><strong>Clasificación y mantenimiento automáticos</strong><span>El sistema excluye películas y series, clasifica TV, radio y música, elimina duplicados y retira señales desaparecidas del proveedor. La guía XMLTV se asocia a los canales compatibles.</span></div></div>
      </div>}
      {message&&<div className={'admin-alert '+message.type} role="status">{message.type==='success'?<CheckCircle2 size={17}/>:<AlertCircle size={17}/>} {message.text}</div>}
      <footer className="admin-footer"><span>MILTVPLUS / CONTROL CENTRAL</span><span>ACCESO PRIVADO · AUDITORÍA ACTIVA</span></footer>
    </section>
  </main>
}
