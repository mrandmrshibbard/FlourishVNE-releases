import React, { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { ArrivalTrigger } from './types';
import { movementTargets, movementLocation, type ControlOwner } from './movementTargets';
import { targetKey } from './model';
const TryControls=lazy(()=>import('./TryControls'));
const field='w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';

export function arrivalOwner(project:VNProject,id:string,screenId?:string):ControlOwner|undefined {
    if(screenId)return {kind:'screen',id:screenId};
    const scene=Object.values(project.scenes).find(s=>s.commands.some(c=>c.id===id));
    return scene?{kind:'scene',id:scene.id}:undefined;
}
export function arrivalChoices(project:VNProject,owner:ControlOwner,anyMovement=false) {
    const controls=owner.kind==='scene'?project.scenes[owner.id!]?.playerControls:project.uiScreens[owner.id!]?.playerControls;
    const movements=[...(controls?.movements??[]),...(owner.kind==='scene'?project.playerControls?.movements??[]:[])];
    return movementTargets(project,owner).filter(row=>anyMovement||movements.some(m=>targetKey(m.target)===targetKey(row.target))).map(row=>({...row,movement:movements.find(m=>targetKey(m.target)===targetKey(row.target))}));
}
export function ArrivalFields({project,id,screenId,value,onChange}:{project:VNProject;id:string;screenId?:string;value?:ArrivalTrigger;onChange:(value:ArrivalTrigger)=>void}) {
    const {t}=useTranslation('ui'),[preview,setPreview]=useState(false),[context,setContext]=useState(''),[anyLocal,setAnyLocal]=useState(false);
    const any=value?!!value.anyMovement:anyLocal;
    const fixed=arrivalOwner(project,id,screenId);
    const contexts=[...Object.values(project.scenes).map(s=>({kind:'scene' as const,id:s.id,name:s.name})),...Object.values(project.uiScreens).map(s=>({kind:'screen' as const,id:s.id,name:s.name}))];
    const owner=fixed??contexts.find(c=>c.kind+':'+c.id===context)??(value&&contexts.find(c=>arrivalChoices(project,c).some(row=>targetKey(row.target)===targetKey(value.target))))??contexts[0];
    const choices=owner?arrivalChoices(project,owner,any):[];
    const row=value&&choices.find(c=>targetKey(c.target)===targetKey(value.target));
    const label=(r:typeof choices[number])=>r.movement?.name||(['playerCharacter','missingTarget'].includes(r.name)?t('movement.'+r.name):r.name);
    const update=(patch:Partial<ArrivalTrigger>)=>{if(value)onChange({...value,...patch});};
    return <section className="space-y-2 rounded border border-[var(--border-default)] p-2" aria-label={t('arrival.title')}>
        {!fixed&&<label className="block">{t('arrival.context')}<select className={field} value={owner?owner.kind+':'+owner.id:''} onChange={e=>setContext(e.target.value)}>{contexts.map(c=><option key={c.kind+':'+c.id} value={c.kind+':'+c.id}>{c.name}</option>)}</select></label>}
        <label className="block">{t('movement.object')}<select className={field} value={row?targetKey(row.target):''} onChange={e=>{const chosen=choices.find(c=>targetKey(c.target)===e.target.value);if(chosen)onChange({...value,...(any?{anyMovement:true}:{}),target:chosen.target,repeat:value?.repeat??'entry',detection:value?.detection??'center'});}}>
            <option value="" disabled>{t(value?'arrival.unavailable':'arrival.choose')}</option>{choices.map(c=><option key={targetKey(c.target)} value={targetKey(c.target)}>{label(c)}</option>)}
        </select></label>
        <label className="flex gap-2"><input type="checkbox" checked={any} onChange={e=>{if(value)update({anyMovement:e.target.checked||undefined});else setAnyLocal(e.target.checked);}}/>{t('arrival.anyMovement')}</label>
        <p className="text-xs">{t('arrival.anyMovementHint')}</p>
        <p className="text-xs">{t('arrival.sameSurface')}</p>
        {!choices.length&&<p role="status" className="text-xs">{t('arrival.noObjects')}</p>}
        {value&&<>
            <label className="block">{t('arrival.repeat')}<select className={field} value={value.repeat} onChange={e=>update({repeat:e.target.value as ArrivalTrigger['repeat']})}><option value="entry">{t('arrival.entry')}</option><option value="visit">{t('arrival.visit')}</option></select></label>
            <p className="text-xs">{t(value.repeat==='visit'?'arrival.visitHint':'arrival.entryHint')}</p>
            <label className="block">{t('arrival.detect')}<select className={field} value={value.detection} onChange={e=>update({detection:e.target.value as ArrivalTrigger['detection']})}><option value="center">{t('arrival.center')}</option><option value="footprint">{t('arrival.footprint')}</option></select></label>
            {value.detection==='footprint'&&<p className="text-xs">{t('arrival.footprintHint')}</p>}
            <label className="flex gap-2"><input type="checkbox" checked={!!value.onAppear} onChange={e=>update({onAppear:e.target.checked})}/>{t('arrival.appear')}</label>
            <p className="text-xs">{t('arrival.restoreHint')}</p>
        </>}
        <p className="text-xs">{t('arrival.actionsHint')}</p>
        {row?.movement&&<div className="flex gap-2"><button type="button" className={field} onClick={()=>setPreview(true)}>{t('arrival.try')}</button>{movementLocation(project,row)&&<button type="button" className={field} onClick={()=>window.dispatchEvent(new CustomEvent('flourish:reference-location',{detail:movementLocation(project,row)}))}>{t('referenceUx.showEditor')}</button>}</div>}
        {preview&&owner&&row?.movement&&<Suspense fallback={null}><TryControls owner={owner} movementId={row.movement!.id} arrivalId={id} onClose={()=>setPreview(false)}/></Suspense>}
    </section>;
}
