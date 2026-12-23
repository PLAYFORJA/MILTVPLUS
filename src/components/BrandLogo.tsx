import React from 'react';
interface BrandLogoProps { compact?: boolean; }
export const BrandLogo: React.FC<BrandLogoProps> = ({compact=false}) => {
  const markId = React.useId().replace(/:/g, '');
  return (
    <div className="flex select-none flex-col items-center" aria-label="MILTVPLUS">
      <svg viewBox="0 0 96 76" className={compact?'h-12 w-[68px]':'h-[68px] w-[92px]'} role="img" aria-label="Símbolo de pantalla MILTVPLUS">
        <defs>
          <linearGradient id={markId + '-frame'} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8CEBFF" /><stop offset="48%" stopColor="#238BFF" /><stop offset="100%" stopColor="#1450C8" />
          </linearGradient>
          <linearGradient id={markId + '-screen'} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#092B4C" /><stop offset="100%" stopColor="#061321" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="80" height="55" rx="12" fill={`url(#${markId}-frame)`} stroke="#9DEBFF" strokeWidth="1.5" />
        <rect x="13" y="13" width="70" height="45" rx="8" fill={`url(#${markId}-screen)`} />
        <path d="M39 23L63 35.5L39 48Z" fill="#54E6E0" />
        <path d="M33 67H63M48 63V67" stroke="#64DCEB" strokeWidth="3" strokeLinecap="round" />
        <circle cx="75" cy="17" r="2" fill="#B9FFFF" />
      </svg>
      <div className={`mt-1 whitespace-nowrap font-display font-black leading-none tracking-[-.055em] ${compact?'text-base':'text-xl'}`}>
        <span className="text-white">MILTV</span><span className="text-[#43D5C4]">PLUS</span>
      </div>
    </div>
  );
};
