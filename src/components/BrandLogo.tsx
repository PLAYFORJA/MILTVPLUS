import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex flex-col items-center select-none">
      <svg
        viewBox="0 0 180 112"
        className={compact ? 'h-12 w-20' : 'h-20 w-32'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="miltvOrbit" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent-cyan)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
          <filter id="miltvGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Orbital neon swoosh */}
        <ellipse
          cx="90"
          cy="60"
          rx="74"
          ry="32"
          transform="rotate(-16 90 60)"
          fill="none"
          stroke="url(#miltvOrbit)"
          strokeWidth="6.5"
          filter="url(#miltvGlow)"
          opacity="0.95"
        />

        {/* Retro TV antennas */}
        <line
          x1="90"
          y1="28"
          x2="70"
          y2="8"
          stroke="#F1F7FF"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <line
          x1="90"
          y1="28"
          x2="112"
          y2="6"
          stroke="#F1F7FF"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* Retro TV body */}
        <rect
          x="45"
          y="26"
          width="90"
          height="64"
          rx="14"
          fill="#061430"
          stroke="#F1F7FF"
          strokeWidth="5.5"
        />

        {/* Inner TV screen */}
        <rect
          x="55"
          y="35"
          width="70"
          height="46"
          rx="8"
          fill="#0B2252"
          stroke="var(--accent-cyan)"
          strokeWidth="1.5"
        />

        {/* Star inside screen */}
        <polygon
          points="90,42 94.5,53 106,53.8 97,61.2 100,72.5 90,66 80,72.5 83,61.2 74,53.8 85.5,53"
          fill="#FFFFFF"
        />
      </svg>

      <div className="mt-0.5 font-display text-xl font-extrabold italic tracking-tight leading-none whitespace-nowrap">
        <span className="text-white">MILTV</span>
        <span style={{ color: 'var(--accent-cyan)' }}>PLUS</span>
      </div>
    </div>
  );
};
