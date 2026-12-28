import {useReferenceModal} from './useReferenceModal';
import {useTranslation} from 'react-i18next';
import React,{useMemo,useState} from 'react';
import type {ReferenceReadinessIssue} from '../../utils/referenceReadiness';
import type {VNProject} from '../../types/project';
import {inventoryProjectReferences,pathKey} from '../../utils/projectReferences';
import {referenceLocation,readinessMessage,openReferenceLocation} from '../../utils/referencePresentation';
export default function ReferencePreviewReview({project,issues,startAt,onCancel,onContinue}:{project:VNProject;issues:ReferenceReadinessIssue[];startAt?:{sceneId:string;index:number}|null;onCancel:()=>void;onContinue:()=>void}){
 const {t}=useTranslation('ui'),root=useReferenceModal(onCancel),[query,setQuery]=useState('');
 const references=useMemo(()=>new Map(inventoryProjectReferences(project).references.map(r=>[pathKey(r.path),r])),[project]);
 const rows=issues.map(issue=>({issue,location:referenceLocation(project,issue.referencePath,t),message:readinessMessage(issue,references.get(pathKey(issue.referencePath)),t)}));
 const filtered=rows.filter(r=>`${r.location} ${r.message}`.toLowerCase().includes(query.toLowerCase()));
 return <div ref={root} role="dialog" aria-modal="true" aria-labelledby="preview-reference-title" className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')onCancel();}}>
  <section className="bg-[var(--bg-primary)] text-[var(--text-primary)] border rounded-xl p-6 w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
   <h2 id="preview-reference-title" className="text-xl font-semibold shrink-0">{t('referenceUx.beforePlay','Check before test play')}</h2>
   <div className="min-h-0 overflow-y-auto mt-3 pr-2">
   {startAt&&<div className="my-3 border rounded p-3 text-sm"><p className="font-medium">{t('referenceUx.startingAt','Starting at:')} {referenceLocation(project,['scenes',startAt.sceneId,'commands',startAt.index],t)}</p><p className="mt-2">{t('referenceUx.freshTest','This starts a test at this command, setting up earlier backgrounds, characters and music where possible. Earlier choices and variable changes aren’t replayed. Joined dialogue starts from the beginning of its group.')}</p></div>}
   <p className="my-3 text-sm">{t('referenceUx.previewIntro','Some parts of your project need attention. Missing content may be skipped or look different in the test. These checks cover the whole project, so some may be outside the part you’re testing. Starting the test doesn’t change your project.')}</p>
   <label className="block text-sm mb-3">{t('referenceUx.findIssue','Find by scene, command type, or name')}<input className="block w-full border rounded p-2 mt-1 bg-[var(--bg-secondary)]" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p className="text-sm mb-2">{t('referenceUx.itemsToCheck','Items to check:')} {filtered.length} / {rows.length}</p>
   <ul className="text-sm space-y-3">{filtered.map(({issue,location,message},i)=><li key={i} className="border rounded p-3"><p className="font-medium">{location}</p><p className="mt-1">{message}</p><button className="underline mt-2" onClick={()=>openReferenceLocation(issue.referencePath,onCancel)}>{t('referenceUx.showEditor','Show in editor')}</button><details className="mt-2 text-[var(--text-secondary)]"><summary>{t('referenceUx.details','Technical details')}</summary><p className="break-all">{issue.message}</p><p className="break-all">{issue.location}</p></details></li>)}</ul>
   {!filtered.length&&<p className="text-sm">{t('referenceUx.noIssuesMatch','No items match this search. Clear the search to see all items.')}</p>}
   </div>
   <div className="flex flex-wrap justify-end gap-3 mt-4 shrink-0"><button autoFocus className="border rounded px-3 py-2" onClick={onCancel}>{t('referenceUx.backEditor','Back to editor')}</button><button className="border rounded px-3 py-2" onClick={()=>{onCancel();window.dispatchEvent(new CustomEvent('flourish:references'));}}>{t('referenceUx.fixLinks','Find and fix missing items')}</button><button className="bg-indigo-600 rounded px-3 py-2" onClick={onContinue}>{t('referenceUx.testAnyway','Test anyway')}</button></div>
  </section>
 </div>;
}
