export type SectionId = 'live' | 'sports' | 'favorites' | 'adult';

export type ChannelCategory =
  | 'Todas'
  | 'Noticias'
  | 'Entretenimiento'
  | 'Cine'
  | 'Deportes'
  | 'Documentales'
  | 'Música'
  | 'Infantil'
  | '+18';

export type SportDiscipline =
  | 'Todos'
  | 'Fútbol'
  | 'Baloncesto'
  | 'Motor'
  | 'Tenis'
  | 'Combate';

export interface EpgProgram {
  title: string;
  startTime: string;
  endTime: string;
  description: string;
  progressPercent: number;
}

export interface Channel {
  id: string;
  number: string;
  name: string;
  countryCode: string;
  countryName: string;
  category: Exclude<ChannelCategory, 'Todas'>;
  resolution: '4K' | '1080p' | '720p';
  language: string;
  backdropUrl?: string;
  streamUrl?: string;
  isAdult?: boolean;
  isCustom?: boolean;
  currentProgram: EpgProgram;
  nextProgram: {
    title: string;
    startTime: string;
  };
}

export interface SportEvent {
  id: string;
  discipline: Exclude<SportDiscipline, 'Todos'>;
  competition: string;
  homeTeam: string;
  awayTeam: string;
  scoreHome?: number;
  scoreAway?: number;
  status: 'En vivo' | 'Próximo' | 'Finalizado';
  timeLabel: string;
  channelId: string;
  channelName: string;
  venue: string;
}

export interface CountryOption {
  code: string;
  name: string;
  region: string;
}
