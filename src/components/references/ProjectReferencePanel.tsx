import {useTranslation} from 'react-i18next';
import React,{useMemo,useState} from 'react';
import {useReferenceModal} from './useReferenceModal';
import {definitionLabel,referenceLocation,referenceKind,openReferenceLocation} from '../../utils/referencePresentation';
import MissingMediaReport from './MissingMediaReport';
import ReferenceStructureReport from './ReferenceStructureReport';
import {useProject} from '../../contexts/ProjectContext';
import {variableOwners} from '../../utils/referenceChange';
import type {VNVariable} from '../../features/variables/types';
import {inventoryProjectReferences,ProjectReference,replaceProjectReferences,targetKey,pathKey} from '../../utils/projectReferences';

export default function ProjectReferencePanel({onClose,initialQuery=''}:{onClose:()=>void;initialQuery?:string}){
 const {t}=useTranslation('ui');
 const root=useReferenceModal(onClose),{project,dispatch}=useProject(),index=useMemo(()=>inventoryProjectReferences(project),[project]);
 const [query,setQuery]=useState(initialQuery),[missingOnly,setMissingOnly]=useState(!initialQuery),[selected,setSelected]=useState<ProjectReference|null>(null),[replacement,setReplacement]=useState(''),[error,setError]=useState('');
 const rows=index.references.filter(r=>r.encoding!=='media'&&(!missingOnly||r.status==='missing'||r.status==='ambiguous')).filter(r=>`${referenceLocation(project,r.path,t)} ${index.definitions.find(d=>targetKey(d)===targetKey(r.target))?.name??''} ${r.label} ${r.target.id}`.toLowerCase().includes(query.toLowerCase()));
 const options=selected?index.definitions.filter(d=>(d.category===selected.target.category||selected.allowedCategories?.includes(d.category))&&(!selected.target.owner||d.owner===selected.target.owner)):[];
 const apply=()=>{try{
  if(!selected)return;const current=index.references.find(r=>pathKey(r.path)===pathKey(selected.path)&&r.encoding===selected.encoding&&r.token===selected.token);
  if(!current||current.value!==selected.value)throw Error('This reference changed. Select its current row again.');
  const target=options.find(d=>targetKey(d)===replacement);if(!target)throw Error('Choose a replacement.');
  const next=replaceProjectReferences(project,[current],target);
  if((dispatch({type:'APPLY_PROJECT_TRANSACTION',payload:{label:'Repair project reference',guard:{projectId:project.id,path:[],value:project},actions:[{type:'UPDATE_PROJECT',payload:next}]}}) as unknown)!==false){setSelected(null);setReplacement('');setError('');}
 }catch(e){setError(e instanceof Error?e.message:String(e));}};
 return <div ref={root} className="fixed inset-0 z-[9999] bg-black/70 p-4 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="reference-panel-title" onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')onClose();}}>
  <section className="bg-[var(--bg-primary)] text-[var(--text-primary)] border rounded-xl w-full max-w-5xl max-h-[90vh] overflow-auto p-5">
   <div className="flex justify-between gap-4"><h2 id="reference-panel-title" className="text-xl font-semibold">{t('referenceUx.panelTitle','Find and fix missing items')}</h2><button autoFocus onClick={onClose}>{t('ui:f03.text_cd86acc3',"Close")}</button></div>
   <p className="text-sm my-3">{t('ui:f03.text_fc239df4',"Find where things are used and fix broken links — no code needed. Changes can be undone. Links made by scripts or plugins may be missed. Media files are checked when you save or build.")}</p>
   <div className="flex gap-4 mb-4"><input aria-label={t('referenceUx.findIssue','Find by scene, command type, or name')} placeholder={t('referenceUx.searchHint','Search a scene, command type, or item name')} value={query} onChange={e=>setQuery(e.target.value)} className="bg-[var(--bg-secondary)] border rounded p-2 flex-1"/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={missingOnly} onChange={e=>setMissingOnly(e.target.checked)}/>{t('referenceUx.onlyProblems','Only items that need attention')}</label></div>
   {selected&&<div className="border rounded p-3 mb-4"><p className="text-sm break-all">{t('ui:f03.text_7710e6aa',"Repair:")}{' '}{referenceLocation(project,selected.path,t)}</p><label className="block my-2">{t('ui:f03.text_f0424567',"Replacement")}<select className="block bg-[var(--bg-secondary)] border rounded p-2 w-full" value={replacement} onChange={e=>setReplacement(e.target.value)}><option value="">{t('ui:f03.text_8718c132',"Choose…")}</option>{options.map(d=><option key={targetKey(d)} value={targetKey(d)}>{definitionLabel(project,d,t)}</option>)}</select></label><button disabled={!replacement} className="bg-indigo-600 rounded p-2 disabled:opacity-50" onClick={apply}>{t('referenceUx.replaceUse','Use this item here')}</button><button className="ml-3" onClick={()=>setSelected(null)}>{t('ui:f03.text_f8741b48',"Cancel repair")}</button>{error&&<p role="alert">{error}</p>}</div>}
   <MissingMediaReport project={project} onClose={onClose}/>
   <ReferenceStructureReport onClose={onClose}/>
   <p className="text-sm mb-2">{rows.length}{' '}{t('ui:f03.text_9edc92b8',"fields found")}</p>
   <details className="border rounded p-3 my-3"><summary>{t('ui:f03.text_af1fdb9f',"Detached generated variables")}</summary><p className="text-sm my-2">{t('ui:f03.text_2c08d6d2',"These hidden variables no longer belong to any system. Check where they’re used before deleting — scripts or old player saves may still rely on them. Media files and recovery history are kept.")}</p><ul className="text-sm max-h-48 overflow-auto">{Object.values<VNVariable>(project.variables??{}).filter(v=>v.isInternal&&!variableOwners(project,v.id).length).map(v=><li key={v.id} className="flex gap-3 py-1"><span className="flex-1">{v.name}{t('ui:f03.text_a909ab0d',"— starts at")}{' '}{JSON.stringify(v.defaultValue)}</span><button onClick={()=>{setQuery(v.id);setMissingOnly(false);}}>{t('ui:f03.text_143fd0d',"Where used")}</button><button onClick={()=>dispatch({type:'DELETE_VARIABLE',payload:{variableId:v.id}})}>{t('ui:f03.text_86e7f61d',"Review deletion")}</button></li>)}</ul></details>
   <ul className="max-h-[50vh] overflow-auto space-y-2">{rows.slice(0,500).map((ref,i)=>{
    const target=index.definitions.find(d=>targetKey(d)===targetKey(ref.target));
    const name=target?definitionLabel(project,target,t):referenceKind(ref.target.category,t)+' — '+t('referenceUx.notFound','not found');
    return <li key={i} className="border rounded p-3 text-sm"><div className="flex justify-between gap-3"><span>{referenceLocation(project,ref.path,t)} → {name} ({ref.status==='resolved'?t('referenceUx.connected','connected'):ref.status==='ambiguous'?t('referenceUx.chooseMatch','choose the intended item'):t('referenceUx.notFound','not found')})</span><span className="flex gap-3 shrink-0"><button onClick={()=>{openReferenceLocation(ref.path,onClose);}}>{t('referenceUx.showEditor','Show in editor')}</button><button onClick={()=>{setSelected(ref);setReplacement('');setError('');}}>{t('ui:f03.text_5618d0d4',"Repair")}</button></span></div><details className="mt-1"><summary>{t('referenceUx.details','Technical details')}</summary><span className="break-all">{ref.label}</span></details></li>;
   })}</ul>{rows.length>500&&<p className="text-sm mt-2">{t('ui:f03.text_b2d52a43',"Showing the first 500 results. Narrow the search to find more.")}</p>}
  </section>
 </div>;
}
