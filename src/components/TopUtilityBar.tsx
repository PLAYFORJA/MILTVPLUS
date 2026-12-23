import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
interface TopUtilityBarProps { pageTitle?: string; onOpenSearch: () => void; }
function formatDateSpanish(date: Date): { time: string; dateStr: string } {
  const time=date.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit',hour12:false});
  const months=['Ene.','Feb.','Mar.','Abr.','May.','Jun.','Jul.','Ago.','Sep.','Oct.','Nov.','Dic.'];
  return {time,dateStr:date.getDate()+' '+months[date.getMonth()]+' '+date.getFullYear()};
}
export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({pageTitle, onOpenSearch}) => {
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),15000);return ()=>window.clearInterval(timer);},[]);
  const {time,dateStr}=formatDateSpanish(now);
  return (
    <header className="miltv-topbar sticky top-0 z-30 flex min-h-[72px] items-center justify-between gap-4 px-4 pb-3 pt-4 backdrop-blur-xl sm:px-7">
      <div className="min-w-0 md:hidden"><p className="font-display text-base font-black tracking-tight text-white"><span aria-hidden="true" className="mr-1 inline-block h-2.5 w-2.5 rotate-45 rounded-[3px] bg-[#F5C451] align-middle" />MILTV<span className="text-[#F5C451]">PLUS</span></p>{pageTitle&&<p className="mt-0.5 truncate text-[10px] font-semibold text-slate-400">{pageTitle}</p>}</div>
      <div className="hidden min-w-0 md:block">{pageTitle?<><h1 className="font-display text-xl font-extrabold tracking-tight text-white">{pageTitle}</h1><p className="mt-0.5 text-[10px] font-medium text-slate-500">MILTVPLUS · Tu entretenimiento, a tu manera</p></>:<p className="font-display text-sm font-bold text-slate-300">Tu televisión, a tu manera</p>}</div>
      <div className="ml-auto flex shrink-0 items-center gap-2.5 sm:gap-4"><button type="button" onClick={onOpenSearch} aria-label="Buscar en MILTVPLUS" title="Buscar en MILTVPLUS (Ctrl+K)" className="tv-focus flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-xs font-bold text-slate-200 transition hover:border-[#F5C451]/40 hover:bg-[#F5C451]/10 hover:text-white"><Search className="h-4 w-4 text-[#FFE7A0]" aria-hidden="true" /><span className="hidden sm:inline">Buscar</span><kbd className="hidden rounded border border-white/10 px-1.5 py-0.5 text-[9px] text-slate-500 lg:inline">Ctrl K</kbd></button><PWAInstallButton /><div className="topbar-clock rounded-xl border px-3 py-2 text-right leading-tight"><div className="font-mono text-sm font-bold tabular-nums text-white sm:text-base">{time}</div><div className="mt-0.5 text-[9px] font-semibold text-slate-500">{dateStr}</div></div></div>
    </header>
  );
};
