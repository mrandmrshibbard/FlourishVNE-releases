import React,{useState} from 'react';
import {useTranslation} from 'react-i18next';
import {MapSurface} from './live-preview/phone/phoneApps';
import {evaluateConditions} from './live-preview/systems/conditionEvaluator';
import {resolveFieldUrl} from '../utils/assetStore';
import type {VNProject,VNMapConfig} from '../types/project';

export default function MapPlaySample({project,map,onClose}:{project:VNProject;map:VNMapConfig;onClose:()=>void}){
 const {t}=useTranslation('ui');
 const [phone,setPhone]=useState(false),[allowed,setAllowed]=useState(true),[destination,setDestination]=useState('');
 const [vars,setVars]=useState<Record<string,string|number|boolean>>(()=>Object.fromEntries(Object.values(project.variables).map(v=>[v.id,v.defaultValue])));
 const resolver=(id:string|null)=>{if(!id)return null;const a=(project.images[id]??project.backgrounds[id]??project.videos[id]) as any;return resolveFieldUrl(project.id,a?.videoUrl??a?.imageUrl)??null;};
 return <div className="fixed inset-0 z-[10003] bg-slate-950 text-white flex p-4 gap-4" role="dialog" aria-modal="true" aria-label={t('f07.map.preview','Try map')}><aside className="w-72 overflow-auto space-y-3"><button onClick={onClose}>{t('f07.map.back','Back to editing')}</button><p>{t('f07.map.sample','Change sample values to test locked locations and travel confirmation. No story actions run and nothing is saved.')}</p><label className="block"><input type="checkbox" checked={phone} onChange={e=>setPhone(e.target.checked)}/>{t('f07.map.phone','Phone-shaped preview')}</label><label className="block"><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/>{t('f07.map.allowed','Allow travel')}</label>{Object.values(project.variables).map(v=><label className="block" key={v.id}>{v.name}{v.type==='boolean'?<input type="checkbox" checked={!!vars[v.id]} onChange={e=>setVars({...vars,[v.id]:e.target.checked})}/>:<input className="block bg-slate-800 p-2 w-full" type={v.type==='number'?'number':'text'} value={String(vars[v.id]??'')} onChange={e=>setVars({...vars,[v.id]:v.type==='number'?Number(e.target.value):e.target.value})}/>}</label>)}<p role="status">{destination&&t('f07.map.chosen','Travel confirmed: {{name}}',{name:destination})}</p></aside><div className="flex-1 flex items-center justify-center"><div style={{width:phone?320:'100%',height:phone?600:undefined,aspectRatio:phone?undefined:`${project.gameResolution?.width??1920}/${project.gameResolution?.height??1080}`,maxHeight:'100%'}}><MapSurface map={map} project={project} variables={vars} assetResolver={resolver} evaluateConditions={(c,v)=>evaluateConditions(c,v,project.variables,project.runtimeRules==='consistent-v1')} travelAllowed={allowed} onLocationTap={loc=>setDestination(loc.name)}/></div></div></div>;
}
