import {ParticleAmountFields,ParticleSendFields,ParticleStartFields} from './ParticleBehaviorFields';
import React,{useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import type {SpawnParticlesCommand,VNParticleConfig} from '../scene/types';
import {NumberField} from '../../components/ui/NumberField';
import ParticleLibrary,{ParticleDialog,ParticleDraft} from './ParticleLibrary';
import ParticleSample from './ParticleSample';
import {ParticleFields,patchParticleConfig,particleFieldClass as field,particleButtonClass as button} from './ParticleFields';
import {modernParticles,particleCommandConfig} from './model';

const known=new Set(Object.keys(particleCommandConfig({}, {config:{behaviorVersion:'particles-v1'} as VNParticleConfig})).concat(['preset','name','customImageId','tintImage','missingImage','blendMode']));
const extensions=(config:VNParticleConfig)=>Object.fromEntries(Object.entries(config??{}).filter(([key])=>!known.has(key))) as VNParticleConfig;
export function ParticleSource({project,command,onChange}:{project:VNProject;command:SpawnParticlesCommand;onChange:(patch:Partial<SpawnParticlesCommand>)=>void}){
    const {t}=useTranslation('ui'),[library,setLibrary]=useState(false),[upgrade,setUpgrade]=useState(false),[sample,setSample]=useState(false),[chosen,setChosen]=useState(''),label=(key:string)=>t('particleLibrary.'+key),resolved=particleCommandConfig(project,command),config={...resolved,...(command.layer!==undefined?{layer:command.layer}:{})};
    const linked=command.particleEffectId&&project.particleEffects?.[command.particleEffectId];
    const use=(id:string)=>{onChange({particleEffectId:id,config:extensions(command.config)});setChosen('');setLibrary(false);};
    return <section className="space-y-2 rounded border border-[var(--border-default)] p-2 text-sm">
        <p>{linked?t('particleLibrary.linkedHint',{name:linked.name}):command.particleEffectId?label('missingEffect'):label('inline')}</p>
        <label className="block">{label('choose')}<select className={field} value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">{label('choose')}</option>{Object.values(project.particleEffects??{}).map(recipe=><option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}</select></label>
        <p>{label('linkHint')}</p><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!chosen} onClick={()=>use(chosen)}>{label('use')}</button><button type="button" className={button} onClick={()=>setLibrary(true)}>{label('manage')}</button>
        <button type="button" className={button} onClick={()=>setSample(true)}>{label('try')}</button></div>
        {command.particleEffectId&&<div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={()=>onChange({particleEffectId:undefined,config})}>{label('detach')}</button><button className={button} type="button" onClick={()=>onChange({config:extensions(command.config),...(command.layer!==undefined?{layer:undefined}:{})})}>{label('resetOverrides')}</button></div>}
        {!modernParticles(config)&&<><p>{label('upgradeHint')}</p><button className={button} type="button" onClick={()=>setUpgrade(true)}>{label('upgrade')}</button></>}
        {library&&<ParticleDialog onClose={()=>setLibrary(false)}><ParticleLibrary onChoose={use} onNavigate={()=>setLibrary(false)}/></ParticleDialog>}
        {upgrade&&<ParticleDialog onClose={()=>setUpgrade(false)}><p>{label('upgradeHint')}</p><ParticleDraft project={project} initial={{...config,behaviorVersion:'particles-v1',missingImage:config.missingImage??'hide',layer:config.layer??2}} onCancel={()=>setUpgrade(false)} onApply={config=>{onChange({config,particleEffectId:undefined});setUpgrade(false);}}/></ParticleDialog>}
        {sample&&<ParticleSample project={project} config={config} onClose={()=>setSample(false)}/>}
    </section>;
}
export function ParticleCommandFields({project,command,onChange,group='all'}:{project:VNProject;command:SpawnParticlesCommand;onChange:(patch:Partial<SpawnParticlesCommand>)=>void;group?:string}){
    const {t}=useTranslation('properties'),{t:ui}=useTranslation('ui'),config=particleCommandConfig(project,command);
    const once=modernParticles(config)&&!config.sendTo&&!!config.burstCount;
    return <div className="space-y-3">{['all','content'].includes(group)&&<><ParticleSource project={project} command={command} onChange={onChange}/><label className="block">{t('particles.particleTag')}<input className={field} value={command.particleTag??''} onChange={e=>onChange({particleTag:e.target.value})}/></label>
        {once?<p className="text-xs" data-testid="particle-once-duration">{t('particles.onceDuration')}</p>
        :<><label className="block">{t('particles.durationSec')}<NumberField mode="required" min={0} max={86400} unit="s" value={command.duration} onChange={duration=>onChange({duration})}/></label><p className="text-xs">{t('particles.durationHint')}</p></>}</>}
        {['all','effects'].includes(group)&&(modernParticles(config)?<>{!config.sendTo&&<ParticleAmountFields value={{...config,...command.config}} onPatch={patch=>onChange({config:patchParticleConfig(command.config,patch)})}/>}<ParticleFields project={project} skip={once?['emitRate']:undefined} value={{...config,...command.config,...(command.layer!==undefined?{layer:command.layer}:{})}} onPatch={patch=>onChange({config:patchParticleConfig(command.config,patch),...(Object.hasOwn(patch,'layer')&&command.layer!==undefined?{layer:patch.layer}:{})})}/><ParticleStartFields project={project} value={{...config,...command.config}} onPatch={patch=>onChange({config:patchParticleConfig(command.config,patch)})}/><ParticleSendFields project={project} command={command} value={{...config,...command.config}} onPatch={patch=>onChange({config:patchParticleConfig(command.config,patch)})} onCommand={onChange}/>
        <details><summary>{ui('particleLibrary.followVariables')}</summary>{(['emitRate','wind','gravity','opacity'] as const).map(key=><label key={key} className="block">{ui('particleLibrary.'+key)}<select className={field} value={command[key+'VariableId']??''} onChange={e=>onChange({[key+'VariableId']:e.target.value||undefined})}><option value="">{ui('particleLibrary.staticValue')}</option>{Object.values(project.variables).filter(v=>v.type==='number').map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>)}</details></>:<p>{ui('particleLibrary.upgradeHint')}</p>)}
    </div>;
}
