import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft, AudioLines, CheckCircle2, CircleAlert, LogOut, Plus,
  RadioTower, RefreshCw, ShieldCheck, ShieldX, Tv2,
} from 'lucide-react'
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

type CatalogItem = {
  item_id: string
  category_slug: 'live_tv' | 'radio' | 'music'
  title: string
  description: string | null
  artwork_url: string | null
  display_number: number | null
  is_featured: boolean
  is_active: boolean
  source_id: string | null
  source_name: string | null
  stream_type: string | null
  stream_enabled: boolean
  created_at: string
}

type ApiError = Error & { context?: Response }
type SourceListResponse = { sources: Provider[] }
type ItemListResponse = { items: CatalogItem[] }
type AdminAction =
  | 'source.list'
  | 'source.register'
  | 'source.verify'
  | 'content.list'
  | 'content.register'
  | 'content.publish'
  | 'content.unpublish'

const categoryLabels = {
  live_tv: 'TV en vivo',
  radio: 'Radios',
  music: 'Música',
} as const

function errorLabel(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

async function responseError(error: unknown): Promise<string> {
  const context = (error as ApiError | null)?.context
  if (context instanceof Response) {
    try {
      const payload = await context.clone().json() as { error?: string }
      switch (payload.error) {
        case 'administrator_role_required':
          return 'La cuenta todavía no tiene el rol administrativo autorizado.'
        case 'invalid_or_expired_session':
        case 'authentication_required':
          return 'La sesión expiró. Volvé a iniciar sesión.'
        case 'admin_backend_not_configured':
          return 'El backend administrativo necesita configuración del servidor.'
        case 'provider_already_registered':
        case 'duplicate_record':
          return 'Ese registro ya existe.'
        case 'license_reference_required':
          return 'Falta la referencia de los derechos de distribución.'
        case 'provider_url_must_be_https_without_credentials_or_query':
          return 'La dirección del proveedor debe ser HTTPS y no incluir credenciales ni parámetros.'
        case 'distribution_rights_confirmation_required':
          return 'Debés confirmar expresamente los derechos de distribución.'
        case 'publication_confirmation_required':
          return 'La publicación necesita confirmación.'
        case 'unpublish_confirmation_required':
          return 'La despublicación necesita confirmación.'
        case 'record_not_found':
          return 'El registro solicitado ya no existe.'
        case 'invalid_content_category':
          return 'El módulo seleccionado no está permitido.'
        case 'relative_stream_path_required':
          return 'Ingresá una ruta relativa del stream, no una URL completa.'
        default:
          return payload.error ?? errorLabel(error)
      }
    } catch {
      return errorLabel(error)
    }
  }
  return errorLabel(error)
}

async function invokeAdmin<T>(
  action: AdminAction,
  payload: Record<string, unknown> = {},
): Promise<T> {
  if (!supabase) throw new Error('No está configurada la conexión con Supabase.')
  const { data, error } = await supabase.functions.invoke<T>('admin-content', {
    body: { action, ...payload },
  })
  if (error) throw new Error(await responseError(error))
  if (data === null) throw new Error('El backend no devolvió una respuesta.')
  return data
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
  const [items, setItems] = useState<CatalogItem[]>([])
  const [categorySlug, setCategorySlug] = useState<'live_tv' | 'radio' | 'music'>('live_tv')
  const [contentTitle, setContentTitle] = useState('')
  const [contentDescription, setContentDescription] = useState('')
  const [artworkUrl, setArtworkUrl] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [relativePath, setRelativePath] = useState('')
  const [streamType, setStreamType] = useState('hls')
  const [displayNumber, setDisplayNumber] = useState('')
  const [featured, setFeatured] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState<'success' | 'error' | 'info'>('info')

  const verifiedProviders = providers.filter(provider =>
    provider.is_enabled && Boolean(provider.license_verified_at),
  )

  async function loadAdminData() {
    const [sourceResult, itemResult] = await Promise.all([
      invokeAdmin<SourceListResponse>('source.list'),
      invokeAdmin<ItemListResponse>('content.list'),
    ])
    setProviders(sourceResult.sources ?? [])
    setItems(itemResult.items ?? [])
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
      if (!data.session) {
        setSession(null)
        return
      }
      try {
        setBusy(true)
        await loadAdminData()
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
    })

    const { data: authListener } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      if (!nextSession) {
        setAuthorized(false)
        setProviders([])
        setItems([])
      }
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!sourceId && verifiedProviders.length > 0) {
      setSourceId(verifiedProviders[0].id)
    } else if (sourceId && !verifiedProviders.some(provider => provider.id === sourceId)) {
      setSourceId(verifiedProviders[0]?.id ?? '')
    }
  }, [sourceId, providers])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = supabase
    if (!client || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error
      await loadAdminData()
      setSession(data.session)
      setAuthorized(true)
      setMessage('Acceso administrativo verificado por el backend.')
      setMessageKind('success')
      setPassword('')
    } catch (cause) {
      setSession(null)
      setAuthorized(false)
      await client.auth.signOut()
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
      const result = await invokeAdmin<{ sourceId: string; message: string }>('source.register', {
        providerName: providerName.trim(),
        baseUrl: baseUrl.trim(),
        licenseReference: licenseReference.trim(),
      })
      setProviderName('')
      setBaseUrl('')
      setLicenseReference('')
      await loadAdminData()
      setMessage(result.message)
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function verifyProvider(provider: Provider) {
    if (busy) return
    const reference = provider.license_reference?.trim() ?? ''
    if (reference.length < 3) {
      setMessage('El proveedor necesita una referencia de licencia o autorización.')
      setMessageKind('error')
      return
    }
    const confirmed = window.confirm(
      'Confirmás que MILTVPLUS tiene derechos de distribución para "' +
      provider.provider_name + '" y que la referencia "' + reference + '" es válida?',
    )
    if (!confirmed) return

    setBusy(true)
    setMessage('')
    try {
      const result = await invokeAdmin<{ verified: boolean }>('source.verify', {
        sourceId: provider.id,
        licenseReference: reference,
        confirmDistributionRights: true,
      })
      if (!result.verified) throw new Error('La fuente no pudo quedar verificada.')
      await loadAdminData()
      setMessage('Proveedor verificado y habilitado. La confirmación quedó registrada.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function registerContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (verifiedProviders.length === 0) {
      setMessage('Primero registrá un proveedor y verificá sus derechos de distribución.')
      setMessageKind('error')
      return
    }

    const parsedDisplayNumber = displayNumber.trim() ? Number(displayNumber) : null
    if (parsedDisplayNumber !== null && (!Number.isInteger(parsedDisplayNumber) || parsedDisplayNumber <= 0)) {
      setMessage('El número de canal debe ser un entero positivo.')
      setMessageKind('error')
      return
    }

    setBusy(true)
    setMessage('')
    try {
      const result = await invokeAdmin<{ contentItemId: string; message: string }>('content.register', {
        categorySlug,
        title: contentTitle.trim(),
        description: contentDescription.trim() || null,
        artworkUrl: artworkUrl.trim() || null,
        sourceId,
        relativePath: relativePath.trim(),
        streamType,
        displayNumber: parsedDisplayNumber,
        isFeatured: featured,
      })
      setContentTitle('')
      setContentDescription('')
      setArtworkUrl('')
      setRelativePath('')
      setDisplayNumber('')
      setFeatured(false)
      await loadAdminData()
      setMessage(result.message)
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function setPublished(item: CatalogItem, publish: boolean) {
    if (busy) return
    const action = publish ? 'publicar' : 'retirar del catálogo'
    const confirmed = window.confirm(
      'Confirmás ' + action + ' "' + item.title + '" en ' + categoryLabels[item.category_slug] + '?',
    )
    if (!confirmed) return

    setBusy(true)
    setMessage('')
    try {
      if (publish) {
        await invokeAdmin('content.publish', {
          contentItemId: item.item_id,
          confirmPublication: true,
        })
      } else {
        await invokeAdmin('content.unpublish', {
          contentItemId: item.item_id,
          confirmUnpublish: true,
        })
      }
      await loadAdminData()
      setMessage(publish ? 'Contenido publicado.' : 'Contenido retirado del catálogo.')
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
      await loadAdminData()
      setMessage('Datos administrativos actualizados.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(await responseError(cause))
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    const client = supabase
    if (!client) return
    setBusy(true)
    const { error } = await client.auth.signOut()
    setSession(null)
    setAuthorized(false)
    setProviders([])
    setItems([])
    setBusy(false)
    setMessage(error ? error.message : 'Sesión cerrada.')
    setMessageKind(error ? 'error' : 'info')
  }

  function changeCategory(value: 'live_tv' | 'radio' | 'music') {
    setCategorySlug(value)
    setStreamType('hls')
  }

  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <a className="admin-back" href="/"><ArrowLeft size={17} /> MILTVPLUS</a>
        <span className="admin-lock"><ShieldCheck size={15} /> PANEL PRIVADO</span>
      </header>

      <section className="admin-content">
        <div className="admin-kicker">MILTVPLUS · CONTROL CENTRAL</div>
        <h1>Administración de contenido</h1>
        <p className="admin-intro">
          Gestión privada de proveedores, TV en vivo, Radios y Música. Las rutas de reproducción permanecen separadas del catálogo público.
        </p>

        {!supabase ? (
          <div className="admin-alert error"><CircleAlert size={18} /> Configurá la conexión con Supabase para acceder al panel.</div>
        ) : !session || !authorized ? (
          <form className="admin-card login-card" onSubmit={signIn}>
            <div className="admin-card-heading">
              <ShieldCheck size={20} />
              <div><h2>Acceso autorizado</h2><p>Ingresá con una cuenta a la que se le haya asignado el rol administrativo desde el servidor.</p></div>
            </div>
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
              <button type="button" onClick={() => void refresh()} disabled={busy}><RefreshCw size={15} /> Actualizar</button>
              <button type="button" onClick={() => void signOut()} disabled={busy}><LogOut size={15} /> Salir</button>
            </div>

            <section className="admin-card">
              <div className="admin-card-heading">
                <ShieldCheck size={20} />
                <div>
                  <h2>Proveedores y derechos</h2>
                  <p>{providers.length} registrados · {verifiedProviders.length} verificados y habilitados.</p>
                </div>
              </div>
              <div className="provider-layout">
                <form className="admin-form" onSubmit={registerProvider}>
                  <h3>Registrar proveedor</h3>
                  <label htmlFor="provider-name">Nombre</label>
                  <input id="provider-name" value={providerName} onChange={event => setProviderName(event.target.value)} minLength={2} maxLength={120} required />
                  <label htmlFor="provider-url">Dirección base HTTPS</label>
                  <input id="provider-url" type="url" value={baseUrl} onChange={event => setBaseUrl(event.target.value)} placeholder="https://proveedor.example" maxLength={500} required />
                  <label htmlFor="provider-license">Referencia contractual o de distribución</label>
                  <textarea id="provider-license" value={licenseReference} onChange={event => setLicenseReference(event.target.value)} minLength={3} maxLength={300} rows={2} required />
                  <button className="admin-primary" type="submit" disabled={busy}>{busy ? 'Procesando…' : 'Registrar pendiente'}</button>
                </form>

                <div className="provider-list">
                  {providers.length === 0 ? (
                    <div className="admin-empty"><CircleAlert size={22} /><strong>No hay proveedores</strong><span>Registrá solamente fuentes cuya distribución esté autorizada.</span></div>
                  ) : providers.map(provider => (
                    <article className="provider-row" key={provider.id}>
                      <div className="provider-heading">
                        <strong>{provider.provider_name}</strong>
                        <span className={provider.is_enabled && provider.license_verified_at ? 'provider-state active' : 'provider-state pending'}>
                          {provider.is_enabled && provider.license_verified_at ? 'Verificado' : 'Pendiente'}
                        </span>
                      </div>
                      <span className="provider-url">{provider.base_url}</span>
                      <span className="provider-license">Referencia: {provider.license_reference ?? 'Sin referencia'}</span>
                      <span className="provider-date">Alta: {new Date(provider.created_at).toLocaleString()}</span>
                      {!provider.license_verified_at && (
                        <button className="admin-secondary" type="button" onClick={() => void verifyProvider(provider)} disabled={busy}>
                          Confirmar derechos y habilitar
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </div>
              <p className="admin-hint">La habilitación requiere confirmación expresa del administrador. Se registra la fecha, responsable y referencia utilizada.</p>
            </section>

            <section className="admin-grid">
              <form className="admin-card admin-form" onSubmit={registerContent}>
                <div className="admin-card-heading"><Plus size={20} /><div><h2>Agregar contenido</h2><p>Se guarda como borrador hasta su publicación.</p></div></div>
                <label htmlFor="content-category">Módulo</label>
                <select id="content-category" value={categorySlug} onChange={event => changeCategory(event.target.value as 'live_tv' | 'radio' | 'music')}>
                  <option value="live_tv">TV en vivo</option>
                  <option value="radio">Radios</option>
                  <option value="music">Música</option>
                </select>
                <label htmlFor="content-title">Nombre del canal, emisora o elemento musical</label>
                <input id="content-title" value={contentTitle} onChange={event => setContentTitle(event.target.value)} minLength={1} maxLength={140} required />
                <label htmlFor="content-description">Descripción</label>
                <textarea id="content-description" value={contentDescription} onChange={event => setContentDescription(event.target.value)} rows={2} maxLength={2000} />
                <label htmlFor="content-artwork">Imagen HTTPS (opcional)</label>
                <input id="content-artwork" type="url" value={artworkUrl} onChange={event => setArtworkUrl(event.target.value)} placeholder="https://cdn.example/imagen.jpg" />
                <label htmlFor="content-source">Proveedor verificado</label>
                <select id="content-source" value={sourceId} onChange={event => setSourceId(event.target.value)} required disabled={verifiedProviders.length === 0}>
                  {verifiedProviders.length === 0
                    ? <option value="">Primero verificá un proveedor</option>
                    : verifiedProviders.map(provider => <option key={provider.id} value={provider.id}>{provider.provider_name}</option>)}
                </select>
                <label htmlFor="content-path">Ruta relativa del stream</label>
                <input id="content-path" value={relativePath} onChange={event => setRelativePath(event.target.value)} placeholder="live/canal/index.m3u8" maxLength={1000} required />
                <label htmlFor="content-stream-type">Formato de reproducción</label>
                <select id="content-stream-type" value={streamType} onChange={event => setStreamType(event.target.value)}>
                  <option value="hls">HLS (.m3u8)</option>
                  {categorySlug === 'live_tv' ? (
                    <option value="dash">DASH (.mpd)</option>
                  ) : (
                    <><option value="mp3">MP3</option><option value="aac">AAC</option></>
                  )}
                  <option value="direct">Directo</option>
                </select>
                {categorySlug === 'live_tv' && (
                  <>
                    <label htmlFor="content-number">Número de canal (opcional)</label>
                    <input id="content-number" type="number" min="1" max="99999" value={displayNumber} onChange={event => setDisplayNumber(event.target.value)} />
                  </>
                )}
                <label className="admin-checkbox"><input type="checkbox" checked={featured} onChange={event => setFeatured(event.target.checked)} /> Destacar en la sección</label>
                <button className="admin-primary" type="submit" disabled={busy || verifiedProviders.length === 0}>
                  {busy ? 'Guardando…' : 'Guardar como borrador'}
                </button>
              </form>

              <section className="admin-card catalog-admin-card">
                <div className="admin-card-heading">
                  <Tv2 size={20} />
                  <div><h2>Catálogo administrado</h2><p>{items.length} elementos · {items.filter(item => item.is_active).length} publicados.</p></div>
                </div>
                {items.length === 0 ? (
                  <div className="admin-empty"><CircleAlert size={22} /><strong>El catálogo está vacío</strong><span>Los canales, emisoras y elementos musicales aparecerán después de ser registrados.</span></div>
                ) : (
                  <div className="catalog-admin-list">
                    {items.map(item => (
                      <article className="catalog-admin-row" key={item.item_id}>
                        <div className="catalog-admin-heading">
                          <div className="catalog-admin-icon">
                            {item.category_slug === 'live_tv' ? <Tv2 size={17} /> : item.category_slug === 'radio' ? <RadioTower size={17} /> : <AudioLines size={17} />}
                          </div>
                          <div className="catalog-admin-name">
                            <strong>{item.title}</strong>
                            <span>{categoryLabels[item.category_slug]} · {item.source_name ?? 'Sin proveedor'} · {item.stream_type ?? 'Sin stream'}</span>
                          </div>
                          <span className={item.is_active ? 'provider-state active' : 'provider-state pending'}>{item.is_active ? 'Publicado' : 'Borrador'}</span>
                        </div>
                        {item.description && <p>{item.description}</p>}
                        <button className={item.is_active ? 'admin-secondary' : 'admin-primary'} type="button" onClick={() => void setPublished(item, !item.is_active)} disabled={busy}>
                          {item.is_active ? 'Retirar del catálogo' : 'Publicar contenido'}
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </section>
          </div>
        )}

        {message && (
          <div className={'admin-alert ' + messageKind} role="status">
            {messageKind === 'success' ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
            {message}
          </div>
        )}
        <div className="admin-security-note">Cada operación requiere JWT válido y rol administrativo verificado por el servidor. Los streams quedan en rutas privadas y se publican únicamente con un proveedor activo y verificado.</div>
      </section>
    </main>
  )
}
