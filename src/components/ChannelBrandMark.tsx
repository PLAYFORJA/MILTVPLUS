import React from 'react';
import { RadioTower } from 'lucide-react';
import { Channel } from '../types/tv';

interface ChannelBrandMarkProps {
  channel: Channel;
  failedLogo?: boolean;
  onImageError?: () => void;
}

const getChannelInitials = (name: string): string => {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase();
};

export const ChannelBrandMark: React.FC<ChannelBrandMarkProps> = React.memo(({ channel, failedLogo, onImageError }) => {
  if (channel.logoUrl && !failedLogo) {
    return <img src={channel.logoUrl} alt={channel.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={onImageError} className="channel-brand-image" />;
  }
  return <span className="channel-brand-fallback" role="img" aria-label={channel.name}><span className="channel-brand-fallback-symbol"><RadioTower aria-hidden="true" /></span><span className="channel-brand-fallback-text">{channel.logoText?.trim() || getChannelInitials(channel.name)}</span></span>;
});
