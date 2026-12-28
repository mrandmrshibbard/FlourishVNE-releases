import React, { useEffect, useRef, useState, useMemo } from 'react';
import {useTranslation} from 'react-i18next';
import type { VNProject } from '../types/project';
import {applyProjectDelta,type ProjectConflict} from '../utils/projectChanges';
import {referenceLocation} from '../utils/referencePresentation';
import AuthoringValuePreview from './AuthoringValuePreview';
export default function ProjectSyncDialog({ project, conflict, failure, onResolve, onCopy, onReviewRecovery }: {
 project:VNProject;conflict?:ProjectConflict;failure?:string;onResolve:(id:number,choice:'current'|'incoming')=>void;onCopy:()=>Promise<boolean>;onReviewRecovery?:()=>void;
}){
 const {t}=useTranslation('ui'),[copying,setCopying]=useState(false),[copied,setCopied]=useState(false),[copyError,setCopyError]=useState(false);
 const dialog=useRef<HTMLDivElement>(null);
 const copyRequest=useRef(0);
 const incomingProject=useMemo(()=>conflict?applyProjectDelta(project,conflict.changes):project,[project,conflict]);
 useEffect(()=>{copyRequest.current++;setCopied(false);setCopyError(false);setCopying(false);return()=>{copyRequest.current++;};},[failure,conflict?.id]);
 useEffect(()=>{
  if(!conflict&&!failure)return;const previous=document.activeElement as HTMLElement|null;dialog.current?.focus();
  const trap=(event:KeyboardEvent)=>{
   if((event.target as HTMLElement)?.closest('[data-studio-recovery]'))return;
   if((event.ctrlKey||event.metaKey)&&['z','y'].includes(event.key.toLowerCase())){event.preventDefault();event.stopPropagation();}
   if(event.key!=='Tab')return;
   const controls=[...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),summary')||[])].filter(e=>e.getClientRects().length>0);
   const first=controls[0],last=controls.at(-1);if(!controls.includes(document.activeElement as HTMLElement)||!event.shiftKey&&document.activeElement===last||event.shiftKey&&document.activeElement===first){event.preventDefault();(event.shiftKey?last:first)?.focus();}
  };
  document.addEventListener('keydown',trap,true);return()=>{document.removeEventListener('keydown',trap,true);if(previous?.isConnected)previous.focus();};
 },[conflict?.id,failure]);
 if(!conflict&&!failure)return null;
 return <div className="fixed inset-0 z-[100000] bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="project-sync-title"><div ref={dialog} tabIndex={-1} className="bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-xl p-6 max-w-4xl w-full shadow-xl max-h-[90vh] flex flex-col">
  <h2 id="project-sync-title" className="text-xl font-semibold mb-3 shrink-0">{failure?t('clarity.sync.failed','This window could not share its edits'):t('clarity.sync.title','Choose which edit to keep')}</h2>
  <div className="min-h-0 overflow-auto pr-2">
   {onReviewRecovery&&<button className="underline text-sm mb-3" onClick={onReviewRecovery}>{t('clarity.sync.recovery','Review recovery copies')}</button>}
   {failure?<>
    <p className="mb-3">{t('clarity.sync.saveFirst','The work you tried to apply is still in this window. Save a recovery copy before closing it. Then reopen this panel from the main editor.')}</p>
    <details className="text-sm mb-4 select-text"><summary>{t('clarity.details','Technical details')}</summary><p className="break-all">{failure}</p></details>
    <button className="btn-primary-gradient px-4 py-2 rounded-lg" disabled={copying} onClick={async()=>{const request=++copyRequest.current;setCopying(true);setCopied(false);setCopyError(false);try{const ok=await onCopy();if(request===copyRequest.current){setCopied(ok);setCopyError(!ok);}}catch{if(request===copyRequest.current)setCopyError(true);}finally{if(request===copyRequest.current)setCopying(false);}}}>{copying?t('clarity.sync.saving','Saving…'):t('clarity.sync.saveCopy','Save a recovery copy')}</button>
    {copied&&<p className="mt-3" role="status">{t('clarity.sync.saved','Recovery copy saved. You can now close this window and reopen the panel.')}</p>}
    {copyError&&<p className="mt-3" role="alert">{t('clarity.sync.notSaved','No recovery file was saved. Keep this window open and try saving the copy again.')}</p>}
   </>:<>
    <p className="mb-3">{t('clarity.sync.source','An edit from this window arrived after the same content had changed:')} <strong>{conflict!.author}</strong>.</p>
    <p className="mb-4 text-sm">{t('clarity.sync.choices','Compare what’s in your project now with the edit from the other window. Nothing is chosen for you — both stay available until you pick.')}</p>
    <ul className="space-y-4">{conflict!.paths.map((path,index)=>{
     const get=(p:any)=>path.reduce((v,key)=>v?.[key],p);
     return <li key={index} className="border rounded p-3"><h3 className="font-semibold mb-2">{referenceLocation(get(project)===undefined?incomingProject:project,path,t)}</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><section><h4 className="font-medium mb-2">{t('clarity.sync.current','Now in your project')}</h4><AuthoringValuePreview project={project} value={get(project)} field={path.at(-1)}/></section><section><h4 className="font-medium mb-2">{t('clarity.sync.other','From the other window')}</h4><AuthoringValuePreview project={incomingProject} value={get(incomingProject)} field={path.at(-1)}/></section></div></li>;
    })}</ul>
    <p className="my-4 text-sm">{t('clarity.sync.wholeEdit','Using the other window’s edit applies all of that edit, and can bring back things that were deleted. Command and choice lists are taken whole, not mixed.')}</p>
    <details className="text-sm mb-3"><summary>{t('clarity.sync.included','Everything included in that edit')}</summary><ul className="list-disc pl-5">{conflict!.changes.map((change,i)=><li key={i}>{referenceLocation(change.after.exists?incomingProject:project,change.path,t)}{!change.after.exists?' — '+t('clarity.sync.removed','will be removed'):''}</li>)}</ul></details>
   </>}
  </div>
  {!failure&&<div className="flex flex-wrap gap-3 pt-4 shrink-0"><button className="px-4 py-2 rounded-lg border border-[var(--border-default)]" onClick={()=>onResolve(conflict!.id,'current')}>{t('clarity.sync.keep','Keep the version in my project')}</button><button className="btn-primary-gradient px-4 py-2 rounded-lg" onClick={()=>onResolve(conflict!.id,'incoming')}>{t('clarity.sync.use','Use the other window’s edit')}</button></div>}
 </div></div>;
}
