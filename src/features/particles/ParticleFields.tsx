import {ParticleCharacterFields} from './ParticleBehaviorFields';
import React,{useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import type {VNParticleConfig} from '../scene/types';
import {NumberField} from '../../components/ui/NumberField';
import {resolveFieldUrl} from '../../utils/assetStore';
import {checkParticleImage} from './images';
import {normalizeParticles,particleDepth,particleDepthPatch,particlePresets,particleRanges,presetParticleConfig,PARTICLE_LIMITS,type ParticleDepth,type ParticleNumber} from './model';
import { assetValues } from '../../utils/assetFolders';

export const particleFieldClass='w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';
export const particleButtonClass='rounded border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 text-sm disabled:opacity-40';
const withoutDepth=(config:VNParticleConfig):Partial<VNParticleConfig>=>{const {weave:_weave,weaveFront:_front,...rest}=config;return rest;};
export const particleImageUrl=(project:VNProject,id:string|null)=>resolveFieldUrl(project.id,id?project.images[id]?.imageUrl:null);
export function ParticleFields({project,value,onPatch,pointer=false,skip}:{pointer?:boolean;project:VNProject;value:Partial<VNParticleConfig>;onPatch:(patch:Partial<VNParticleConfig>)=>void;
    skip?:ParticleNumber[]}){
    const {t}=useTranslation('ui'),{t:tp}=useTranslation('properties'),config=normalizeParticles(value),[status,setStatus]=useState(''),request=useRef<AbortController>();
    useEffect(()=>()=>request.current?.abort(),[]);
    const label=(key:string)=>t('particleLibrary.'+key);
    const numbers=(keys:ParticleNumber[])=><div className="grid grid-cols-2 gap-2">{keys.map(key=><label key={key} className="block">{label(key)}<NumberField mode="optional" value={value[key]} default={config[key]} min={particleRanges[key][0]} max={particleRanges[key][1]} step={key==='layer'?1:.1} onChange={n=>{
        const patch:Partial<VNParticleConfig>={[key]:n};
        for(const [min,max]of [['speedMin','speedMax'],['sizeMin','sizeMax']] as const){if(key===min&&n!==undefined&&n>config[max])patch[max]=n;if(key===max&&n!==undefined&&n<config[min])patch[min]=n;}
        onPatch(patch);
    }}/></label>)}</div>;
    const check=(key:'fadeOut'|'shrink'|'tintImage'|'upright')=><label className="flex gap-2 items-center"><input type="checkbox" checked={!!config[key]} onChange={e=>onPatch({[key]:e.target.checked})}/>{key==='tintImage'?label('tint'):tp('particles.'+key)}</label>;
    const chooseImage=async(id:string)=>{
        request.current?.abort();const controller=new AbortController();request.current=controller;if(!id){onPatch({customImageId:null});setStatus('');return;}
        setStatus('checking');try{const blob=await checkParticleImage(particleImageUrl(project,id)??'',controller.signal),bitmap=await createImageBitmap(blob);const tooLarge=Math.max(bitmap.width,bitmap.height)>PARTICLE_LIMITS.imageSide||bitmap.width*bitmap.height*4>PARTICLE_LIMITS.imageBytes;bitmap.close();if(tooLarge)throw Error('limit');if(!controller.signal.aborted){onPatch({customImageId:id});setStatus('');}}
        catch(error){if(!controller.signal.aborted)setStatus((error as Error).message==='limit'?'limit':'unsupported');}
    };
    return <div className="space-y-3 text-sm">
        <label className="block">{tp('particles.preset')}<select className={particleFieldClass} value={config.preset??'none'} onChange={e=>{const preset=e.target.value as NonNullable<VNParticleConfig['preset']>,keep={missingImage:config.missingImage,layer:config.layer};
            onPatch(pointer?{...normalizeParticles({preset,behaviorVersion:'particles-v1',...keep}),customImageId:undefined,tintImage:undefined}
                :{...withoutDepth(presetParticleConfig(preset,keep)),customImageId:undefined,tintImage:undefined,...(preset!=='fireflies'&&config.preset==='fireflies'?{pulse:undefined}:{})});}}>{particlePresets.map(preset=><option key={preset} value={preset}>{tp('particles.preset'+(preset==='none'?'Custom':preset[0].toUpperCase()+preset.slice(1)))}</option>)}</select></label>
        <p>{label('units')}</p>
        <label className="block">{tp('particles.shape')}<select className={particleFieldClass} value={config.shape} onChange={e=>onPatch({shape:e.target.value as VNParticleConfig['shape'],preset:'none'})}>{['circle','square','star','heart','sparkle','custom'].map(shape=><option key={shape} value={shape}>{shape==='custom'?label('customShape'):tp('particles.shape'+shape[0].toUpperCase()+shape.slice(1))}</option>)}</select></label>
        {config.shape==='custom'&&<div className="space-y-2">
            <label className="block">{label('customShape')}<select className={particleFieldClass} value={config.customImageId??''} disabled={status==='checking'} onChange={e=>void chooseImage(e.target.value)}>
                <option value="">{label('chooseImage')}</option>{config.customImageId&&!project.images[config.customImageId]&&<option value={config.customImageId}>{label('missing')}</option>}
                {assetValues(project.images).filter(image=>!image.isVideo&&!image.videoUrl).map(image=><option key={image.id} value={image.id}>{image.name}</option>)}
            </select></label><p>{label('formats')}</p>{status&&<p role="status">{label(status)}</p>}{check('tintImage')}
            <label className="block">{label('fallback')}<select className={particleFieldClass} value={config.missingImage??'hide'} onChange={e=>onPatch({missingImage:e.target.value as any})}><option value="hide">{label('fallbackHide')}</option><option value="circle">{label('fallbackCircle')}</option></select></label>
        </div>}
        {numbers(((pointer?['lifetime','sizeMin','sizeMax','speedMin','speedMax','directionMin','directionMax','gravity','wind','rotationSpeed','opacity']:['emitRate','lifetime','sizeMin','sizeMax','speedMin','speedMax','directionMin','directionMax','gravity','wind','rotationSpeed','opacity','layer']) as ParticleNumber[]).filter(key=>!skip?.includes(key)))}
        {!pointer&&!value.startFrom&&<fieldset><legend>{tp('particles.emissionArea')}</legend>{numbers(['emitterX','emitterY','emitterWidth','emitterHeight'])}</fieldset>}
        {!pointer&&(()=>{const depth=particleDepth(config);return <div className="space-y-1" data-testid="particle-weave">
            <label className="block">{tp('particles.depth','In front or behind characters')}<select className={particleFieldClass} value={depth} onChange={e=>onPatch(particleDepthPatch(e.target.value as ParticleDepth,config))}>
                <option value="front">{tp('particles.depthFront','In front of characters')}</option>
                <option value="back">{tp('particles.depthBack','Behind characters')}</option>
                <option value="mixed">{tp('particles.depthMixed','Some in front, some behind')}</option>
            </select></label>
            {depth==='mixed'&&<label className="block pl-6">{tp('particles.weaveFront','Share in front (%)')}<NumberField mode="optional" value={value.weaveFront===undefined?undefined:Math.round(value.weaveFront*100)} default={50} min={5} max={95} step={5} onChange={n=>onPatch({weaveFront:n===undefined?undefined:Math.max(.05,Math.min(.95,n/100))})}/></label>}
            {depth==='mixed'&&<p className="pl-6 text-xs text-[var(--text-muted)]">{tp('particles.weaveHint','Each particle stays on one side. The ones behind look a little smaller and softer, for depth.')}</p>}
        </div>;})()}
        {!pointer&&<ParticleCharacterFields value={value} onPatch={onPatch}/>}
        <label className="block">{tp('f06.particles.blend','How particles blend')}<select className={particleFieldClass} value={config.blendMode??'source-over'} onChange={e=>onPatch({blendMode:e.target.value as any})}>{['source-over','lighter','screen','overlay'].map(mode=><option key={mode} value={mode}>{label('blend_'+mode)}</option>)}</select></label>
        <fieldset><legend>{tp('particles.colors')}</legend><div className="flex flex-wrap gap-2">{config.colors.map((color,i)=><label key={i}>{i+1}<input type="color" aria-label={tp('particles.colors')+' '+(i+1)} value={color} onChange={e=>onPatch({colors:config.colors.map((old,n)=>n===i?e.target.value:old)})}/><button className={particleButtonClass} type="button" disabled={config.colors.length===1} onClick={()=>onPatch({colors:config.colors.filter((_,n)=>n!==i)})}>{t('particleLibrary.remove')}</button></label>)}</div><button type="button" className={particleButtonClass} disabled={config.colors.length>=8} onClick={()=>onPatch({colors:[...config.colors,'#FFFFFF']})}>{tp('f06.particle.addColor','Add color')}</button></fieldset>
        {check('fadeOut')}{check('shrink')}{check('upright')}
        <p>{label('limits')}</p>
    </div>;
}
export function patchParticleConfig(config:Partial<VNParticleConfig>,patch:Partial<VNParticleConfig>){const next={...config,...patch};for(const key of Object.keys(next))if(next[key]===undefined)delete next[key];return next as VNParticleConfig;}
