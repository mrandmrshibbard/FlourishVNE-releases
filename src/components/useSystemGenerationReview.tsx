import React,{useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import type {ProjectAction} from '../state/actions';
import {prepareGeneration} from '../features/systems/generationDraft';
import {sameProjectValue} from '../utils/projectHistory';
import {makePresentationReviewProject} from '../utils/uiPlaySample';
import {ProjectProvider} from '../contexts/ProjectContext';
import LivePreview from './LivePreview';

export function useSystemGenerationReview(project:VNProject,dispatch:(action:ProjectAction)=>unknown,onApplied?:(result:any)=>void){
 const {t}=useTranslation('ui');
 const [draft,setDraft]=useState<ReturnType<typeof prepareGeneration<any>>|null>(null);
 const [sample,setSample]=useState<VNProject|null>(null),[sampleScreen,setSampleScreen]=useState<string|null>(null);
 const [error,setError]=useState('');
 const [reviewCopy,setReviewCopy]=useState<{title:string;explain:string;apply:string}|null>(null);
 const [sampleValues,setSampleValues]=useState<Record<string,string|number|boolean>>({}),[search,setSearch]=useState('');
 const reviewTransaction=<T,>(_dispatch:unknown,label:string,build:(dispatch:(action:ProjectAction)=>void)=>T,copy?:{title:string;explain:string;apply:string}):T|undefined=>{
   setReviewCopy(copy??null);
   try{setDraft(prepareGeneration(project,label,build));setSampleValues({});setSearch('');setSampleScreen(null);setError('');}catch{setError(t('f07.generate.invalid','This setup could not be prepared. Check the selected items, names and numbers, then try again.'));}
   return undefined;
 };
 const areas:Record<string,string>={uiScreens:t('f07.generate.screens','Screens'),variables:t('f07.generate.values','Saved values'),items:t('f07.generate.items','Items'),itemCollections:t('f07.generate.lists','Item lists'),characters:t('f07.generate.characters','Character outfit links'),ui:t('f07.generate.settings','Game settings')};
 const settingNames:Record<string,string>={phoneMapId:t('f07.generate.phoneMap','Phone map'),phoneButtons:t('f07.generate.phoneApps','Phone apps'),phoneContacts:t('f07.generate.phoneContacts','Phone contacts'),phoneWallpapers:t('f07.generate.phoneWallpapers','Phone wallpapers'),characterCreatorScreenId:t('f07.generate.startScreen','Character creation screen'),playerCharacterVarId:t('f07.generate.player','Chosen player character'),playerCharacterNameVarId:t('f07.generate.playerName','Player name'),gameHudScreenId:t('f07.generate.hud','Game HUD')};
 const pretty=(name:string)=>settingNames[name]??name.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^phone /,'Phone ');
 const changed=draft&&!sameProjectValue(project,draft.source);
 const review=(!draft&&!error)?null:createPortal(<div className="fixed inset-0 z-[10001] bg-black/80 flex items-center justify-center p-4"><section role="dialog" aria-modal="true" aria-label={reviewCopy?.title??t('f07.generate.title','Review your new setup')} className="bg-slate-900 text-white rounded-xl p-6 w-full max-w-3xl max-h-full overflow-auto space-y-4">
 <h2 className="text-xl font-semibold">{reviewCopy?.title??t('f07.generate.title','Review your new setup')}</h2>
 <p>{reviewCopy?.explain??t('f07.generate.explain','This adds new content you can edit. Your customized screens stay as they are, and shared items and saved values are reused only where shown. Check any game-setting changes before applying — Undo removes everything this added.')}</p>
 {draft&&<><ul className="space-y-1">{draft.changes.map((c,i)=><li key={i}>{c.kind==='add'?t('f07.generate.add','Add'):t('f07.generate.update','Update')} — {areas[c.area]}: {pretty(c.name)}{c.after!==undefined&&<span className="text-slate-300"> — {c.before!==undefined?`${c.before} → `:''}{c.after}</span>}</li>)}</ul>
 {!reviewCopy&&<p>{t('f07.generate.valuesHelp','Reused values keep their starting values. Item art and effects stay linked to the item. The created layout and styling are your own copies to edit.')}</p>}
 <label className="block">{t('f07.generate.preview','Try the prepared game or screen')}<select className="m-2 bg-slate-800 p-2" value={sampleScreen??''} onChange={e=>setSampleScreen(e.target.value||null)}><option value="">{t('f07.generate.wholeGame','Start game')}</option>{Object.values(draft.project.uiScreens).map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <details><summary>{t('f07.generate.sampleValues','Test with different starting values')}</summary><p>{t('f07.generate.sampleHelp','These values are only for this preview. Try owned items, money, stock or character choices without changing the setup you will apply.')}</p><input className="bg-slate-800 p-2 my-2 w-full" aria-label={t('f07.generate.search','Find a saved value')} placeholder={t('f07.generate.search','Find a saved value')} value={search} onChange={e=>setSearch(e.target.value)}/><div className="max-h-48 overflow-auto">{Object.values(draft.project.variables).filter((v:any)=>v.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map((v:any)=><label key={v.id} className="flex justify-between gap-2 py-1">{v.name}{v.type==='boolean'?<input type="checkbox" checked={Boolean(sampleValues[v.id]??v.defaultValue)} onChange={e=>setSampleValues({...sampleValues,[v.id]:e.target.checked})}/>:<input className="bg-slate-800 px-2" type={v.type==='number'?'number':'text'} value={String(sampleValues[v.id]??v.defaultValue??'')} onChange={e=>setSampleValues({...sampleValues,[v.id]:v.type==='number'?Number(e.target.value):e.target.value})}/>}</label>)}</div></details>
 <button className="border rounded px-3 py-2" onClick={()=>{const copy=makePresentationReviewProject(draft.project,true,crypto.randomUUID());for(const [id,value] of Object.entries(sampleValues))if(copy.variables[id])copy.variables[id].defaultValue=value as string|number|boolean;setSample(copy);}}>{t('f07.generate.try','Preview without applying')}</button>
 {changed&&<p role="alert">{t('f07.generate.stale','Your project changed while this review was open. Cancel and prepare the setup again to include those edits.')}</p>}
 <button disabled={!!changed} className="ml-3 bg-sky-700 disabled:opacity-40 rounded px-3 py-2" onClick={()=>{try{if(dispatch(draft.action)!==false){onApplied?.(draft.result);setDraft(null);setError('');}}catch{setError(t('f07.generate.failed','The setup was not applied. Close this review and prepare it again.'));}}}>{reviewCopy?.apply??t('f07.generate.apply','Apply this setup')}</button></>}
 {error&&<p role="alert">{error}</p>}<button className="ml-3 underline" onClick={()=>{setDraft(null);setError('');}}>{t('f07.generate.cancel','Cancel')}</button>
 </section>{sample&&<div className="fixed inset-0 z-[10002] flex flex-col bg-slate-950"><button className="p-3 text-white" onClick={()=>setSample(null)}>{t('f07.generate.back','Back to review')}</button><div className="relative min-h-0 flex-1" style={{contain:'layout paint'}}><ProjectProvider key={sample.id} initialProject={sample} authoring={false}><LivePreview hideCloseButton startScreenId={sampleScreen} onClose={()=>setSample(null)}/></ProjectProvider></div></div>}</div>,document.body);
 return {reviewTransaction,review};
}
