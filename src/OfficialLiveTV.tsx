import { useMemo, useState } from 'react'
import { ExternalLink, Heart, Signal, Tv2, Volume2 } from 'lucide-react'

type Channel = {
  id: string
  number: string
  name: string
  group: 'Noticias' | 'Aire'
  channelId: string
  logo: string
  officialUrl: string
  tagline: string
}

export const officialChannels: Channel[] = [
  {
    id: 'tvpublica',
    number: '001',
    name: 'TV PÚBLICA',
    group: 'Aire',
    channelId: 'UCs231K71Bnu5295_x0MB5Pg',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/TVP_-_Televisi%C3%B3n_P%C3%BAblica_(2021).svg',
    officialUrl: 'https://www.youtube.com/channel/UCs231K71Bnu5295_x0MB5Pg/live',
    tagline: 'Televisión Pública · señal oficial en vivo',
  },
  {
    id: 'telefe',
    number: '002',
    name: 'TELEFE',
    group: 'Aire',
    channelId: 'UCHc3el42hXKKhjs_1vzWk9A',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Telefe_Logo.svg',
    officialUrl: 'https://www.youtube.com/channel/UCHc3el42hXKKhjs_1vzWk9A/live',
    tagline: 'Telefe · transmisiones oficiales según programación',
  },
  {
    id: 'eltrece',
    number: '003',
    name: 'ELTRECE',
    group: 'Aire',
    channelId: 'UC0DM_mHV2u6dj8ig51GkQwg',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Eltrece_logotipo_2018.png',
    officialUrl: 'https://www.youtube.com/channel/UC0DM_mHV2u6dj8ig51GkQwg/live',
    tagline: 'eltrece · transmisiones oficiales según programación',
  },
  {
    id: 'america',
    number: '004',
    name: 'AMÉRICA TV',
    group: 'Aire',
    channelId: 'UC6NVDkuzY2exMOVFw4i9oHw',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Americatvlogo2015.svg',
    officialUrl: 'https://www.youtube.com/channel/UC6NVDkuzY2exMOVFw4i9oHw/live',
    tagline: 'América TV · señal oficial en vivo',
  },
  {
    id: 'tn',
    number: '005',
    name: 'TN',
    group: 'Noticias',
    channelId: 'UCj6PcyLvpnIRT_2W_mwa9Aw',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/TN_todo_noticias_logo.svg',
    officialUrl: 'https://www.youtube.com/@todonoticias/live',
    tagline: 'Todo Noticias · transmisión oficial 24 horas',
  },
  {
    id: 'c5n',
    number: '006',
    name: 'C5N',
    group: 'Noticias',
    channelId: 'UCFgk2Q2mVO1BklRQhSv6p0w',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/C5N.svg',
    officialUrl: 'https://www.youtube.com/@c5n/live',
    tagline: 'Canal 5 Noticias · transmisión oficial 24 horas',
  },
  {
    id: 'canal26',
    number: '007',
    name: 'CANAL 26',
    group: 'Noticias',
    channelId: 'UCrpMfcQNog595v5gAS-oUsQ',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Canal_26_logo_(2022).svg',
    officialUrl: 'https://www.youtube.com/@canal26/live',
    tagline: 'Canal 26 · noticias en vivo',
  },
  {
    id: 'cronica',
    number: '008',
    name: 'CRÓNICA TV',
    group: 'Noticias',
    channelId: 'UCT7KFGv6s2a-rh2Jq8ZdM1g',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/Cr%C3%B3nica_TV_logotipo_(2016).png',
    officialUrl: 'https://www.youtube.com/@cronicatv/live',
    tagline: 'Crónica TV · transmisión oficial 24 horas',
  },
  {
    id: 'a24',
    number: '009',
    name: 'A24',
    group: 'Noticias',
    channelId: 'UCR9120YBAqMfntqgRTKmkjQ',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/A24_(2025).svg',
    officialUrl: 'https://www.youtube.com/@A24com/live',
    tagline: 'A24 · noticias en vivo las 24 horas',
  },
  {
    id: 'lnmas',
    number: '010',
    name: 'LN+',
    group: 'Noticias',
    channelId: 'UCba3hpU7EFBSk817y9qZkiA',
    logo: 'https://commons.wikimedia.org/wiki/Special:FilePath/La-Nacion-Mas-Logo.svg',
    officialUrl: 'https://www.youtube.com/channel/UCba3hpU7EFBSk817y9qZkiA/live',
    tagline: 'La Nación Más · canal oficial en vivo',
  },
]

export default function OfficialLiveTV() {
  const [selectedId, setSelectedId] = useState(officialChannels[0].id)
  const [favorites, setFavorites] = useState<string[]>([])
  const [tab, setTab] = useState<'channels' | 'favorites'>('channels')
  const [filter, setFilter] = useState('Todos')
  const selected = officialChannels.find(channel => channel.id === selectedId) ?? officialChannels[0]
  const visible = useMemo(() => officialChannels.filter(channel =>
    (tab !== 'favorites' || favorites.includes(channel.id)) &&
    (filter === 'Todos' || channel.group === filter)
  ), [tab, favorites, filter])

  function toggleFavorite(id: string) {
    setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  return (
    <div className="live-tv-screen">
      <section className="live-tv-player-stage" aria-label="Reproductor de televisión en vivo">
        <div className="live-tv-player">
          <iframe
            key={selected.channelId}
            src={`https://www.youtube-nocookie.com/embed/live_stream?channel=${selected.channelId}&autoplay=1&mute=0&playsinline=1&rel=0`}
            title={selected.name + ' · señal oficial en vivo'}
            tabIndex={0}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <div className="live-tv-player-brand"><span className="live-dot" /> PLAYER OFICIAL <i /> MILTVPLUS</div>
        </div>
        <div className="live-tv-now">
          <div className="live-tv-now-logo"><img src={selected.logo} alt={selected.name} onError={event => { event.currentTarget.style.display = 'none' }} /><strong>{selected.name}</strong></div>
          <div className="live-tv-now-copy"><span>SEÑAL SELECCIONADA · ARGENTINA</span><h1>{selected.name}</h1><p>{selected.tagline}</p></div>
          <a className="live-tv-official-link" href={selected.officialUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir señal oficial</a>
        </div>
      </section>

      <section className="live-tv-library">
        <div className="live-tv-tabs" role="tablist" aria-label="Biblioteca de canales">
          <button role="tab" aria-selected={tab === 'channels'} className={tab === 'channels' ? 'is-active' : ''} onClick={() => setTab('channels')}><Tv2 size={17} /> Canales</button>
          <button role="tab" aria-selected={tab === 'favorites'} className={tab === 'favorites' ? 'is-active' : ''} onClick={() => setTab('favorites')}><Heart size={17} /> Favoritos <span>{favorites.length}</span></button>
        </div>
        <div className="live-tv-filter-row">
          <div className="live-tv-country"><span className="argentina-flag">🇦🇷</span><strong>ARGENTINA</strong><span>10 canales oficiales</span></div>
          <div className="live-tv-filters" aria-label="Filtrar canales">
            {['Todos', 'Aire', 'Noticias'].map(value => <button key={value} className={filter === value ? 'selected' : ''} onClick={() => setFilter(value)}>{value}</button>)}
          </div>
        </div>
        {visible.length ? (
          <div className="live-tv-channel-list">
            {visible.map(channel => (
              <article key={channel.id} className={selectedId === channel.id ? 'live-tv-channel selected' : 'live-tv-channel'}>
                <button className="live-tv-channel-main" onClick={() => setSelectedId(channel.id)} aria-pressed={selectedId === channel.id}>
                  <span className="live-tv-channel-number">{channel.number}</span>
                  <span className="live-tv-channel-logo"><img src={channel.logo} alt="" onError={event => { event.currentTarget.style.display = 'none' }} /><b>{channel.name}</b></span>
                  <span className="live-tv-channel-info"><strong>{channel.name}</strong><small>{channel.tagline}</small></span>
                  <span className="live-tv-channel-status"><i /> FUENTE OFICIAL</span>
                </button>
                <button className={favorites.includes(channel.id) ? 'live-tv-favorite active' : 'live-tv-favorite'} onClick={() => toggleFavorite(channel.id)} aria-label={favorites.includes(channel.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}><Heart size={18} fill={favorites.includes(channel.id) ? 'currentColor' : 'none'} /></button>
              </article>
            ))}
          </div>
        ) : (
          <div className="live-tv-empty-favorites"><Heart size={25} /><strong>Todavía no guardaste canales.</strong><span>Marcá el corazón de una señal para encontrarla acá.</span></div>
        )}
        <div className="live-tv-source-note"><Signal size={14} /><span>Reproducción mediante el reproductor oficial de YouTube. La disponibilidad de cada directo depende de la emisora y de la región.</span><Volume2 size={14} /></div>
      </section>
    </div>
  )
}
