import React from 'react';
interface BrandLogoProps { compact?: boolean; }
export const BrandLogo: React.FC<BrandLogoProps> = ({compact=false}) => (
  <div className="flex select-none flex-col items-center">
    <svg viewBox="0 0 96 76" className={compact?'h-12 w-[68px]':'h-[68px] w-[92px]'} role="img" aria-label="Símbolo MILTVPLUS">
      <defs>
        <linearGradient id="miltvplus-mark" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF1A8" />
          <stop offset="48%" stopColor="#FFC83D" />
          <stop offset="100%" stopColor="#C77B12" />
        </linearGradient>
        <linearGradient id="miltvplus-screen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B2A12" />
          <stop offset="100%" stopColor="#090909" />
        </linearGradient>
      </defs>
      <path d="M15 8Q15 4 20 7L83 35Q91 39 83 44L20 70Q14 73 14 66Z" fill="url(#miltvplus-mark)" stroke="#FFE28A" strokeWidth="1.5" />
      <path d="M29 24L65 40L29 56Z" fill="#080808" opacity=".92" />
      <path d="M18 10L18 66" stroke="#FFF5C9" strokeWidth="2" opacity=".7" />
    </svg>
    <div className={`mt-1 whitespace-nowrap font-display font-black leading-none tracking-[-.055em] ${compact?'text-base':'text-xl'}`}>
      <span className="text-white">MILTV</span><span className="text-[#FFC83D]">PLUS</span>
    </div>
  </div>
);
