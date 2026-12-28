import React from 'react';
import {useTranslation} from 'react-i18next';
export interface ProjectRecoveryChoice {id:string;key:string;title:string;savedAt:number;isCheckpoint?:boolean;isRetained?:boolean;}
export default function ProjectRecoveryList({copies,onOpen,formatAge}:{copies:ProjectRecoveryChoice[];onOpen:(copy:ProjectRecoveryChoice)=>void;formatAge:(time:number)=>string}){
 const {t}=useTranslation('ui');
 const groups=new Map<string,ProjectRecoveryChoice[]>();for(const copy of copies)groups.set(copy.id,[...(groups.get(copy.id)||[]),copy]);
 return <div className="space-y-3 mb-4 max-h-72 overflow-y-auto">
  <p className="text-sm text-[var(--text-secondary)]">{t('clarity.recovery.chooseTime','Pick a backup time to open and look at. Other backups are kept. When you first save, choose a new file name if you want to keep the original project file too.')}</p>
  {[...groups].map(([id,items])=><section key={id} className="rounded-lg border border-[var(--border-default)] p-2">
   <h3 className="font-semibold text-[var(--text-primary)] px-1 mb-2">{items[0].title}</h3>
   {items.map(copy=><button key={copy.key} onClick={()=>onOpen(copy)} className="w-full text-left p-3 mb-1 rounded-lg bg-[var(--bg-tertiary)] hover:bg-[var(--accent-cyan)]/20 border border-transparent hover:border-[var(--accent-cyan)]/30">
    <span className="block text-sm font-medium">{copy.isRetained?t('clarity.recovery.kept','Recovery copy kept for later'):copy.isCheckpoint?'Earlier recovery':'Latest recovery'}</span>
    <time className="block text-sm text-[var(--text-secondary)]" dateTime={new Date(copy.savedAt).toISOString()}>{new Date(copy.savedAt).toLocaleString()} · {formatAge(copy.savedAt)}</time>
    {copy.title!==items[0].title&&<span className="text-sm">Title at that time: {copy.title}</span>}
   </button>)}
  </section>)}
 </div>;
}
