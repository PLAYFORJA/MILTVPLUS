import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { getLocalEpgProgramsForPlaylist, getLocalPlaylists, type LocalPlaylist } from '../lib/playlistStore'
import { ensureDefaultPublicPlaylist } from '../lib/defaultPublicPlaylist'

export type StartupStep = {
  id: string
  label: string
  weight: number
  required?: boolean
  run: () => Promise<void>
}

export type StartupUpdate = {
  percent: number
  current: string
  completed: string[]
  error?: string
  notices?: string[]
}

export type StartupResult = {
  mode: 'online' | 'local'
  notices: string[]
  playlistCount: number
  channelCount: number
  epgProgramCount: number
}

const requiredModules = ['live_tv', 'radio', 'music'] as const

export async function runStartup(onUpdate: (state: StartupUpdate) => void): Promise<StartupResult> {
  const completed: string[] = []
  const notices: string[] = []
  let localPlaylists: LocalPlaylist[] = []
  let epgProgramCount = 0
  let backendReady = Boolean(isSupabaseConfigured && supabase)

  const addNotice = (message: string) => {
    if (!notices.includes(message)) notices.push(message)
  }

  const steps: StartupStep[] = [
    {
      id: 'runtime',
      label: 'Inicializando aplicación y comprobando compatibilidad',
      weight: 10,
      required: true,
      run: async () => {
        if (typeof window === 'undefined' || typeof document === 'undefined') {
          throw new Error('MILTVPLUS necesita un entorno de navegador compatible.')
        }
        if (typeof window.fetch !== 'function') {
          throw new Error('Este dispositivo no dispone de soporte de conexión HTTP.')
        }
      },
    },
    {
      id: 'configuration',
      label: 'Comprobando servicios remotos opcionales',
      weight: 7,
      run: async () => {
        if (!backendReady) {
          addNotice('Modo local activo: el catálogo integrado y las listas del dispositivo siguen disponibles sin configurar Supabase.')
        }
      },
    },
    {
      id: 'backend',
      label: 'Verificando conexión con el catálogo remoto',
      weight: 10,
      run: async () => {
        if (!backendReady || !supabase) return
        try {
          const { data, error } = await supabase
            .from('content_categories')
            .select('slug,title,sort_order')
            .eq('is_enabled', true)
            .order('sort_order', { ascending: true })

          if (error) throw error
          const actual = new Set((data ?? []).map(item => item.slug))
          const missing = requiredModules.filter(slug => !actual.has(slug))
          const unexpected = [...actual].filter(slug => !requiredModules.includes(slug as typeof requiredModules[number]))
          if (missing.length || unexpected.length) {
            const details = [
              missing.length ? `faltan ${missing.join(', ')}` : '',
              unexpected.length ? `hay módulos no permitidos: ${unexpected.join(', ')}` : '',
            ].filter(Boolean).join('; ')
            throw new Error(`El catálogo remoto no coincide con los módulos permitidos (${details}).`)
          }
        } catch (cause) {
          backendReady = false
          const message = cause instanceof Error ? cause.message : 'No se pudo validar Supabase.'
          addNotice(`Catálogo remoto no disponible: ${message} Se continúa con la biblioteca local.`)
        }
      },
    },
    {
      id: 'storage',
      label: 'Preparando almacenamiento local',
      weight: 12,
      run: async () => {
        try {
          const key = '__miltvplus_storage_probe__'
          window.localStorage.setItem(key, 'ok')
          if (window.localStorage.getItem(key) !== 'ok') {
            throw new Error('La lectura del almacenamiento local no devolvió el valor esperado.')
          }
          window.localStorage.removeItem(key)
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'El almacenamiento web no está disponible.'
          addNotice(`Almacenamiento del navegador limitado: ${message}`)
        }
        try {
          await getLocalPlaylists()
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'No se pudo abrir IndexedDB.'
          addNotice(`La biblioteca local no está disponible: ${message}`)
        }
      },
    },
    {
      id: 'playlists',
      label: 'Cargando catálogo público y listas del dispositivo',
      weight: 12,
      run: async () => {
        try {
          await ensureDefaultPublicPlaylist()
          localPlaylists = await getLocalPlaylists()
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'No se pudieron leer las listas.'
          addNotice(`No se pudo cargar la biblioteca local: ${message}`)
          localPlaylists = []
        }
      },
    },
    {
      id: 'channels',
      label: 'Procesando canales y secciones compatibles',
      weight: 10,
      run: async () => {
        const allowed = new Set(['live_tv', 'radio', 'music'])
        const unsupported = localPlaylists.flatMap(playlist => playlist.channels).filter(channel => !allowed.has(channel.section))
        if (unsupported.length) {
          addNotice('Se detectaron elementos incompatibles en una lista antigua; se mostrarán únicamente TV en vivo, Radios y Música.')
        }
      },
    },
    {
      id: 'epg',
      label: 'Consultando programación EPG local',
      weight: 9,
      run: async () => {
        try {
          const programs = await Promise.all(localPlaylists.map(playlist => getLocalEpgProgramsForPlaylist(playlist.id)))
          epgProgramCount = programs.reduce((count, entries) => count + entries.length, 0)
          try { window.sessionStorage.setItem('miltvplus_startup_epg_count', String(epgProgramCount)) } catch { /* optional diagnostic */ }
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'No se pudo consultar la guía EPG.'
          addNotice(`La guía EPG local no se pudo consultar: ${message}`)
        }
      },
    },
    {
      id: 'player',
      label: 'Preparando compatibilidad del reproductor',
      weight: 9,
      run: async () => {
        const audio = document.createElement('audio')
        const video = document.createElement('video')
        if (typeof audio.canPlayType !== 'function' || typeof video.canPlayType !== 'function') {
          addNotice('El navegador ofrece compatibilidad multimedia limitada; algunas señales pueden no reproducirse.')
        }
      },
    },
    {
      id: 'catalog',
      label: 'Comprobando contenido remoto (opcional)',
      weight: 10,
      run: async () => {
        if (!backendReady || !supabase) return
        const [items, genres, guide] = await Promise.all([
          supabase.from('content_items').select('id,title,category_id,is_active').limit(1),
          supabase.from('content_genres').select('id,slug').eq('is_enabled', true).limit(1),
          supabase.from('epg_programs').select('id,content_item_id,starts_at,ends_at').limit(1),
        ])
        const failure = items.error ?? genres.error ?? guide.error
        if (failure) {
          backendReady = false
          addNotice(`El catálogo remoto no respondió: ${failure.message}. La reproducción local permanece disponible.`)
        }
      },
    },
    {
      id: 'ready',
      label: 'Finalizando el arranque y guardando diagnóstico',
      weight: 11,
      run: async () => {
        try {
          window.sessionStorage.setItem('miltvplus_last_successful_startup', new Date().toISOString())
        } catch {
          addNotice('El diagnóstico temporal del inicio no pudo guardarse; esto no afecta la reproducción.')
        }
      },
    },
  ]

  const totalWeight = steps.reduce((total, step) => total + step.weight, 0)
  let completedWeight = 0
  onUpdate({ percent: 0, current: 'Iniciando diagnóstico…', completed: [], notices: [] })

  for (const step of steps) {
    onUpdate({
      percent: Math.floor((completedWeight / totalWeight) * 100),
      current: step.label,
      completed: [...completed],
      notices: [...notices],
    })
    try {
      await step.run()
      completedWeight += step.weight
      completed.push(step.id)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Error desconocido durante el arranque.'
      if (step.required) {
        onUpdate({
          percent: Math.floor((completedWeight / totalWeight) * 100),
          current: step.label,
          completed: [...completed],
          error: message,
          notices: [...notices],
        })
        throw new Error(message, { cause })
      }
      addNotice(`${step.label}: ${message}`)
      completedWeight += step.weight
      completed.push(step.id)
    }
    onUpdate({
      percent: Math.floor((completedWeight / totalWeight) * 100),
      current: step.label,
      completed: [...completed],
      notices: [...notices],
    })
  }

  onUpdate({ percent: 100, current: 'MILTVPLUS está listo', completed: [...completed], notices: [...notices] })
  return {
    mode: backendReady ? 'online' : 'local',
    notices,
    playlistCount: localPlaylists.length,
    channelCount: localPlaylists.reduce((count, playlist) => count + playlist.channels.length, 0),
    epgProgramCount,
  }
}
