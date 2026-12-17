import React from 'react';
interface BrandLogoProps { compact?: boolean; }
export const BrandLogo: React.FC<BrandLogoProps> = ({compact=false}) => (
  <div className="flex select-none flex-col items-center">
    <svg viewBox="0 0 96 76" className={compact?'h-12 w-[68px]':'h-[68px] w-[92px]'} role="img" aria-label="Símbolo MILTVPLUS">
      <defs><linearGradient id="miltvplus-mark" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#69ead9" /><stop offset="58%" stopColor="#2bb9b4" /><stop offset="100%" stopColor="#ff806d" /></linearGradient><linearGradient id="miltvplus-screen" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#173c4a" /><stop offset="100%" stopColor="#091725" /></linearGradient></defs>
      <rect x="10" y="7" width="76" height="62" rx="19" fill="#0b1c2a" stroke="rgba(122,238,222,.35)" strokeWidth="1.5" />
      <path d="M29 52V25l19 18 19-18v27" fill="none" stroke="url(#miltvplus-mark)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 32l17 11-17 11z" fill="#f4fffd" opacity=".96" /><circle cx="74" cy="18" r="4" fill="#ff806d" />
    </svg>
    <div className={\`mt-1 whitespace-nowrap font-display font-black leading-none tracking-[-.055em] \${compact?'text-base':'text-xl'}\`}><span className="text-white">MILTV</span><span className="text-[#78e5d7]">PLUS</span></div>
  </div>
);
