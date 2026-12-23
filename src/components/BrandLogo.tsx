import React from 'react';
interface BrandLogoProps { compact?: boolean; }
export const BrandLogo: React.FC<BrandLogoProps> = ({compact=false}) => {
  const markId = React.useId().replace(/:/g, '');
  return (
    <div className="flex select-none flex-col items-center" aria-label="MILTVPLUS">
      <svg viewBox="0 0 96 76" className={compact?'h-12 w-[68px]':'h-[68px] w-[92px]'} role="img" aria-label="Símbolo de reproducción MILTVPLUS">
        <defs>
          <linearGradient id={markId + '-gold-mark'} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF0B0" />
            <stop offset="48%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#A87512" />
          </linearGradient>
        </defs>
        <path d="M12 6.5 83.5 35.2c5.8 2.4 5.8 6.9 0 9.3L12 73c-5.2 2.1-8.5-.8-8.5-6.2V12.7c0-5.4 3.3-8.3 8.5-6.2Z" fill={`url(#${markId}-gold-mark)`} stroke="#FFE7A0" strokeWidth="1.5" />
        <path d="M27 21.5 62.5 40 27 57.5Z" fill="#080704" opacity=".92" />
      </svg>
      <div className={`mt-1 whitespace-nowrap font-display font-black leading-none tracking-[-.055em] ${compact?'text-base':'text-xl'}`}>
        <span className="text-white">MILTV</span><span className="text-[#F5C451]">PLUS</span>
      </div>
    </div>
  );
};
