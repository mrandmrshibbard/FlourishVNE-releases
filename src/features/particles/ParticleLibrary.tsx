import React,{useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import {useProject} from '../../contexts/ProjectContext';
import {useModalFocus} from '../../components/ui/useModalFocus';
import type {VNProject} from '../../types/project';
import type {VNParticleConfig} from '../scene/types';
import type {ParticleRecipe} from '../player-controls/types';
import {referencesTo} from '../../utils/projectReferences';
import {referenceLocation,openReferenceLocation} from '../../utils/referencePresentation';
import {modernParticles,newParticleConfig} from './model';
import {ParticleFields,patchParticleConfig,particleFieldClass as field,particleButtonClass as button} from './ParticleFields';
import ParticleSample from './ParticleSample';

export function ParticleDraft({project,initial,onApply,onCancel,name,uses}:{project:VNProject;initial:VNParticleConfig;onApply:(config:VNParticleConfig,name?:string)=>void;onCancel:()=>void;name?:string;uses?:React.ReactNode;key?:string}){
    const {t}=useTranslation('ui'),[config,setConfig]=useState(()=>structuredClone(initial)),[title,setTitle]=useState(name??''),[sample,setSample]=useState(false),label=(key:string)=>t('particleLibrary.'+key);
    return <div className="space-y-3 p-3" data-particle-draft>
        {name!==undefined&&<label className="block">{label('name')}<input className={field} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
        {uses}<button className={button} type="button" onClick={()=>setSample(true)}>{label('try')}</button>
        {modernParticles(config)?<ParticleFields project={project} value={config} onPatch={patch=>setConfig(c=>patchParticleConfig(c,patch))}/>:<><p>{label('upgradeHint')}</p><button type="button" className={button} onClick={()=>setConfig(c=>({...c,behaviorVersion:'particles-v1',missingImage:c.missingImage??'hide',layer:c.layer??2}))}>{label('upgrade')}</button></>}
        <div className="flex gap-2"><button type="button" className={button} disabled={name!==undefined&&!title.trim()} onClick={()=>onApply(config,title.trim())}>{label('save')}</button><button className={button} type="button" onClick={onCancel}>{label('cancel')}</button></div>
        {sample&&<ParticleSample project={project} config={config} onClose={()=>setSample(false)}/>}
    </div>;
}
export function ParticleDialog({children,onClose}:{children:React.ReactNode;onClose:()=>void}){
    const {t}=useTranslation('ui'),focus=useModalFocus(true,onClose);
    return createPortal(<div ref={focus} role="dialog" aria-modal="true" aria-label={t('particleLibrary.title')} className="fixed inset-0 z-[2147483500] bg-black/70 flex items-center justify-center p-4"><div className="w-full max-w-3xl max-h-[90vh] overflow-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] p-4"><button className={button} type="button" onClick={onClose}>{t('particleLibrary.close')}</button>{children}</div></div>,document.body);
}
export default function ParticleLibrary({onChoose,onNavigate}:{onChoose?:(id:string)=>void;onNavigate?:()=>void}){
    const {project,dispatch}=useProject(),{t}=useTranslation('ui'),[search,setSearch]=useState(''),[draft,setDraft]=useState<ParticleRecipe|null>(null),label=(key:string)=>t('particleLibrary.'+key);
    const recipes=(Object.values(project.particleEffects??{}) as ParticleRecipe[]).filter(effect=>effect.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
    const uses=draft?referencesTo(project,{category:'particleEffects',id:draft.id}):[];
    const add=()=>setDraft({id:crypto.randomUUID(),name:label('newEffect'),config:newParticleConfig()});
    const remove=(id:string)=>{const next={...project.particleEffects};delete next[id];dispatch({type:'UPDATE_PROJECT',payload:{particleEffects:next}});};
    return <section className="flex-1 overflow-auto p-4 space-y-3" aria-label={label('title')}>
        <h3 className="text-lg font-semibold">{label('title')}</h3>
        {!draft&&<><label className="block">{label('search')}<input className={field} value={search} onChange={e=>setSearch(e.target.value)}/></label><button type="button" className={button} onClick={add}>{label('newEffect')}</button>
            <div className="space-y-2">{recipes.map(recipe=><div key={recipe.id} className="flex flex-wrap items-center gap-2 rounded border border-[var(--border-default)] p-3"><span className="flex-1">{recipe.name}</span>
                {onChoose&&<button type="button" className={button} onClick={()=>onChoose(recipe.id)}>{label('use')}</button>}
                <button type="button" className={button} onClick={()=>setDraft(structuredClone(recipe))}>{label('edit')}</button>
                <button type="button" className={button} onClick={()=>setDraft({...structuredClone(recipe),id:crypto.randomUUID(),name:t('particleLibrary.copyName',{name:recipe.name})})}>{label('copy')}</button>
                <button type="button" className={button} onClick={()=>remove(recipe.id)}>{label('remove')}</button>
            </div>)}</div>{!recipes.length&&<p>{label('empty')}</p>}</>}
        {draft&&<ParticleDraft key={draft.id} project={project} name={draft.name} initial={draft.config} uses={uses.length?<div><p>{t('particleLibrary.usesWarning',{count:uses.length})}</p><ul>{uses.map((use,i)=><li key={i}><button type="button" className="underline text-left" onClick={()=>openReferenceLocation(use.path,()=>{setDraft(null);onNavigate?.();})}>{referenceLocation(project,use.path,t as any)}</button></li>)}</ul></div>:null}
            onCancel={()=>setDraft(null)} onApply={(config,name)=>{dispatch({type:'UPDATE_PROJECT',payload:{particleEffects:{...project.particleEffects,[draft.id]:{...draft,name:name!,config}}}});setDraft(null);}}/>}
    </section>;
}
