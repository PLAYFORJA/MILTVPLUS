import React from 'react';
import { CineArtTheme } from '../types/tv';

interface CineArtworkProps {
  theme: CineArtTheme;
  variant?: 'banner' | 'poster' | 'backdrop';
  className?: string;
}

export const CineArtwork: React.FC<CineArtworkProps> = ({
  theme,
  variant = 'poster',
  className = '',
}) => {
  const renderScene = () => {
    switch (theme) {
      case 'future':
        return (
          <svg viewBox="0 0 400 300" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <radialGradient id="fut-planet" cx="72%" cy="28%" r="46%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#040b1a" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="fut-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#040d24" />
                <stop offset="50%" stopColor="#0c2659" />
                <stop offset="100%" stopColor="#27124f" />
              </linearGradient>
            </defs>
            <rect width="400" height="300" fill="url(#fut-bg)" />
            <circle cx="290" cy="82" r="95" fill="url(#fut-planet)" />
            <circle cx="290" cy="82" r="56" fill="#071a42" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.5" />
            {/* Spaceships */}
            <polygon points="150,58 188,46 176,66" fill="#93c5fd" opacity="0.85" />
            <polygon points="330,68 378,52 362,78" fill="#bae6fd" opacity="0.9" />
            {/* Ground ridge */}
            <path d="M0 245 Q130 215 260 235 T400 220 L400 300 L0 300 Z" fill="#050c1d" />
            {/* Center Armored Hero */}
            <ellipse cx="260" cy="142" rx="18" ry="20" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
            <path d="M248 138 Q260 132 272 138 L270 148 Q260 152 250 148 Z" fill="#00d4ff" opacity="0.9" />
            <path d="M235 168 L285 168 L294 242 L226 242 Z" fill="#1e293b" stroke="#60a5fa" strokeWidth="1.5" />
            <rect x="252" y="182" width="16" height="22" rx="4" fill="#00a3ff" opacity="0.85" />
            {/* Secondary Explorers */}
            <circle cx="195" cy="166" r="12" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
            <path d="M178 182 L212 182 L218 242 L172 242 Z" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
            <circle cx="328" cy="162" r="13" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
            <path d="M312 178 L344 178 L350 242 L306 242 Z" fill="#111827" stroke="#f87171" strokeOpacity="0.6" strokeWidth="1.5" />
          </svg>
        );
      case 'action':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <radialGradient id="act-glow" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#f97316" stopOpacity="0.8" />
                <stop offset="50%" stopColor="#b91c1c" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#040b1a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="300" height="400" fill="#081326" />
            <rect width="300" height="400" fill="url(#act-glow)" />
            {/* Helicopter silhouette */}
            <line x1="35" y1="68" x2="115" y2="68" stroke="#cbd5e1" strokeWidth="3" />
            <ellipse cx="75" cy="82" rx="26" ry="11" fill="#0f172a" />
            <polygon points="180,260 280,220 300,290" fill="#fb923c" opacity="0.22" />
            {/* Hero tactical silhouette */}
            <circle cx="150" cy="145" r="24" fill="#1e293b" stroke="#fb923c" strokeOpacity="0.6" strokeWidth="2" />
            <path d="M105 182 Q150 165 195 182 L212 310 L88 310 Z" fill="#0f172a" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.5" />
            <line x1="120" y1="225" x2="215" y2="205" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
            {/* Sparks */}
            <circle cx="62" cy="240" r="3" fill="#fbbf24" />
            <circle cx="238" cy="195" r="2.5" fill="#fb923c" />
            <circle cx="218" cy="285" r="3.5" fill="#fde047" />
          </svg>
        );
      case 'space':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <radialGradient id="spc-earth" cx="70%" cy="62%" r="55%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
                <stop offset="60%" stopColor="#1e40af" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="300" height="400" fill="#020817" />
            <circle cx="42" cy="52" r="1.5" fill="#fff" opacity="0.8" />
            <circle cx="240" cy="48" r="1.8" fill="#bae6fd" opacity="0.9" />
            <circle cx="195" cy="110" r="1.2" fill="#fff" opacity="0.7" />
            <circle cx="220" cy="255" r="125" fill="url(#spc-earth)" />
            {/* Astronaut */}
            <circle cx="104" cy="182" r="32" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="3" />
            <ellipse cx="110" cy="182" rx="20" ry="18" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <path d="M62 222 Q104 205 144 226 L154 328 L52 328 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
            <rect x="85" y="246" width="38" height="24" rx="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          </svg>
        );
      case 'cyber':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="300" height="400" fill="#07051a" />
            {/* Neon city towers */}
            <rect x="18" y="65" width="46" height="235" fill="#120c2e" stroke="#a855f7" strokeOpacity="0.5" />
            <rect x="74" y="40" width="54" height="260" fill="#0f172a" stroke="#00d4ff" strokeOpacity="0.6" />
            <rect x="188" y="55" width="44" height="245" fill="#150d34" stroke="#ec4899" strokeOpacity="0.6" />
            <rect x="242" y="80" width="42" height="220" fill="#0d1326" stroke="#38bdf8" strokeOpacity="0.5" />
            {/* Neon street reflection */}
            <polygon points="100,400 138,245 162,245 200,400" fill="#1e1b4b" opacity="0.7" />
            <line x1="150" y1="245" x2="150" y2="395" stroke="#e879f9" strokeWidth="2" strokeDasharray="8 8" />
            {/* Three silhouettes */}
            <circle cx="150" cy="212" r="11" fill="#020617" stroke="#00d4ff" strokeWidth="1.5" />
            <path d="M136 226 L164 226 L168 296 L132 296 Z" fill="#020617" />
            <circle cx="110" cy="222" r="9" fill="#020617" stroke="#e879f9" strokeWidth="1.5" />
            <path d="M98 234 L122 234 L126 292 L94 292 Z" fill="#020617" />
            <circle cx="190" cy="222" r="9" fill="#020617" stroke="#38bdf8" strokeWidth="1.5" />
            <path d="M178 234 L202 234 L206 292 L174 292 Z" fill="#020617" />
          </svg>
        );
      case 'kingdom':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="kng-sky" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#92400e" />
                <stop offset="55%" stopColor="#1e293b" />
                <stop offset="100%" stopColor="#090d16" />
              </linearGradient>
            </defs>
            <rect width="300" height="400" fill="url(#kng-sky)" />
            {/* Castle keep */}
            <rect x="35" y="130" width="44" height="170" fill="#0f172a" opacity="0.75" />
            <polygon points="35,130 57,96 79,130" fill="#1e293b" />
            {/* Sword & Warriors */}
            <line x1="150" y1="88" x2="150" y2="275" stroke="#e2e8f0" strokeWidth="4" />
            <line x1="130" y1="226" x2="170" y2="226" stroke="#fbbf24" strokeWidth="4" />
            <circle cx="150" cy="158" r="22" fill="#1c1917" stroke="#fbbf24" strokeWidth="2" />
            <path d="M110 192 Q150 176 190 192 L204 310 L96 310 Z" fill="#111827" stroke="#d97706" strokeWidth="1.5" />
          </svg>
        );
      case 'eclipse':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <radialGradient id="ecl-sun" cx="50%" cy="42%" r="42%">
                <stop offset="32%" stopColor="#000000" />
                <stop offset="42%" stopColor="#fef08a" />
                <stop offset="54%" stopColor="#f59e0b" stopOpacity="0.85" />
                <stop offset="78%" stopColor="#7c2d12" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#050507" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="300" height="400" fill="#070506" />
            <circle cx="150" cy="168" r="135" fill="url(#ecl-sun)" />
            <circle cx="150" cy="168" r="56" fill="#030305" stroke="#fde68a" strokeOpacity="0.75" strokeWidth="2" />
            <path d="M0 320 Q150 290 300 320 L300 400 L0 400 Z" fill="#030304" />
          </svg>
        );
      case 'comedy':
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="cmd-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#065f46" />
                <stop offset="55%" stopColor="#0f766e" />
                <stop offset="100%" stopColor="#041e18" />
              </linearGradient>
            </defs>
            <rect width="300" height="400" fill="url(#cmd-bg)" />
            <circle cx="150" cy="175" r="76" fill="#fde047" opacity="0.18" />
            <ellipse cx="128" cy="118" rx="14" ry="44" fill="#f8fafc" />
            <ellipse cx="172" cy="118" rx="14" ry="44" fill="#f8fafc" />
            <circle cx="150" cy="186" r="52" fill="#f8fafc" />
            <circle cx="134" cy="178" r="7" fill="#0f172a" />
            <circle cx="166" cy="178" r="7" fill="#0f172a" />
            <ellipse cx="150" cy="198" rx="10" ry="6" fill="#fb7185" />
          </svg>
        );
      case 'doc':
      default:
        return (
          <svg viewBox="0 0 300 400" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect width="300" height="400" fill="#041524" />
            <polygon points="20,300 110,120 195,300" fill="#0f2f4a" />
            <polygon points="120,300 205,145 290,300" fill="#0b2238" />
            <circle cx="220" cy="92" r="36" fill="#38bdf8" opacity="0.3" />
            <circle cx="220" cy="92" r="20" fill="#bae6fd" opacity="0.7" />
          </svg>
        );
    }
  };

  return (
    <div
      className={`relative overflow-hidden ${
        variant === 'backdrop' ? 'opacity-65' : ''
      } ${className}`}
    >
      {renderScene()}
    </div>
  );
};
