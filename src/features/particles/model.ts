import type {VNParticleConfig, SpawnParticlesCommand} from '../scene/types';
import type {VNProject} from '../../types/project';
import {resolveConfig} from '../../components/live-preview/ParticleSystem';
import {sceneCharacterZ,sceneOverlayZ} from '../screen/stacking';

export const PARTICLE_LIMITS = {emitters:32, perEmitter:512, total:4096, burst:256, images:16, imageBytes:64*1024*1024, imageSide:4096, canvasPixels:8*1024*1024};
export const particlePresets = ['none','fireflies','sparks','bubbles','confetti','embers','dust','petals','magic','stars'] as const;
export const particleRanges = {
    emitRate:[0,500], lifetime:[.05,30], speedMin:[0,2000], speedMax:[0,2000],
    sizeMin:[0,1024], sizeMax:[0,1024], gravity:[-2000,2000], wind:[-2000,2000],
    directionMin:[-360,360], directionMax:[-360,360], rotationSpeed:[-1440,1440], opacity:[0,1],
    emitterX:[-100,200], emitterY:[-100,200], emitterWidth:[0,200], emitterHeight:[0,200], layer:[-100,100],
} as const;
export type ParticleNumber = keyof typeof particleRanges;
export const modernParticles = (config?:Partial<VNParticleConfig>) => config?.behaviorVersion === 'particles-v1';

export function normalizeParticles(input:Partial<VNParticleConfig>):VNParticleConfig {
    const config=resolveConfig(input as VNParticleConfig);
    if(!modernParticles(config))return config;
    const defaults=resolveConfig({} as VNParticleConfig);
    for(const [key,[min,max]] of Object.entries(particleRanges)){
        const n=config[key]; config[key]=Math.max(min,Math.min(max,Number.isFinite(n)?n:defaults[key]??2));
    }
    config.speedMax=Math.max(config.speedMin,config.speedMax); config.sizeMax=Math.max(config.sizeMin,config.sizeMax);
    config.colors=(Array.isArray(config.colors)?config.colors:[]).filter(c=>typeof c==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c)).slice(0,8);
    if(!config.colors.length)config.colors=['#FFFFFF'];
    if(!['circle','square','star','heart','sparkle','custom'].includes(config.shape))config.shape='circle';
    if(!['source-over','screen','lighter','overlay'].includes(config.blendMode??''))config.blendMode='source-over';
    config.missingImage=config.missingImage==='circle'?'circle':'hide';
    return config;
}
export function particleCommandConfig(project:Pick<VNProject,'particleEffects'>,command:Pick<SpawnParticlesCommand,'particleEffectId'|'config'>){
    const recipe=command.particleEffectId?project.particleEffects?.[command.particleEffectId]:undefined;
    return normalizeParticles({...recipe?.config,...command.config});
}
export const NEW_EFFECT_START:Partial<Record<NonNullable<VNParticleConfig['preset']>,Partial<VNParticleConfig>>>={
    fireflies:{pulse:true,weave:true},
    petals:{lifetime:18,speedMin:40,speedMax:80,directionMin:240,directionMax:300,gravity:6,wind:4,fadeOut:false,weave:true},
    confetti:{lifetime:9,speedMin:40,speedMax:100,directionMin:240,directionMax:300,gravity:25,wind:4,weave:true},
    dust:{weave:true},
    bubbles:{weave:true},
    embers:{weave:true},
    magic:{sizeMin:8,sizeMax:16},
};
export function newParticleConfig(preset:VNParticleConfig['preset']='fireflies'):VNParticleConfig {
    return presetParticleConfig(preset,{missingImage:'hide',layer:2});
}
export function presetParticleConfig(preset:VNParticleConfig['preset'],keep:Partial<VNParticleConfig>={}):VNParticleConfig {
    return normalizeParticles({preset,behaviorVersion:'particles-v1',...keep,...(preset?NEW_EFFECT_START[preset]:undefined)});
}
export type ParticleDepth='front'|'back'|'mixed';
export function particleDepth(config:Pick<VNParticleConfig,'weave'|'weaveFront'|'layer'>):ParticleDepth{
    if(config.weave){const share=config.weaveFront??.5;return share<=0?'back':share>=1?'front':'mixed';}
    return sceneOverlayZ(config.layer??2)<sceneCharacterZ(0)?'back':'front';
}
export function particleDepthPatch(depth:ParticleDepth,config:Pick<VNParticleConfig,'weave'|'weaveFront'|'layer'>):Partial<VNParticleConfig>{
    const under=sceneOverlayZ(config.layer??2)<sceneCharacterZ(0);
    if(depth==='mixed'){const share=config.weaveFront;return {weave:true,weaveFront:share!==undefined&&share>0&&share<1?share:undefined};}
    if(depth==='back')return !config.weave&&under?{}:{weave:true,weaveFront:0};
    return {weave:undefined,weaveFront:undefined,...(under?{layer:2}:{})};
}
export interface ParticleOwner {kind:'scene'|'screen';id:string}
export interface ParticleEffect {
    instanceId?:string;tag:string;config:VNParticleConfig;startTime:number;duration:number;
    owner?:ParticleOwner;remainingMs?:number;fadeRemainingMs?:number;fadingOut?:boolean;fadeOutDuration?:number;
    varBindings?:{emitRate?:string|null;wind?:string|null;gravity?:string|null;opacity?:string|null};
    arrive?:'each'|'all';arriveActions?:import('../../types/shared').VNUIAction[];
    sendProgress?:{sent:number;arrived:number;fired?:boolean};
}
export const particleOwnerKey=(owner:ParticleOwner)=>JSON.stringify([owner.kind,owner.id]);
export const particleSlot=(owner:ParticleOwner,tag:string)=>JSON.stringify([owner.kind,owner.id,tag]);
export function removeParticleOwner(effects:Record<string,ParticleEffect>,owner:ParticleOwner){
    const entries=Object.entries(effects).filter(([,e])=>!modernParticles(e.config)||!e.owner||particleOwnerKey(e.owner)!==particleOwnerKey(owner));
    return entries.length===Object.keys(effects).length?effects:Object.fromEntries(entries);
}
export function restoredParticles(effects:Record<string,ParticleEffect>,project:Pick<VNProject,'runtimeLifecycle'|'uiScreens'>,screens:string[]){
    return Object.fromEntries(Object.entries(effects).filter(([,e])=>!modernParticles(e.config)||true
        &&(e.owner?.kind==='scene'||!!e.owner&&screens.includes(e.owner.id)&&project.uiScreens[e.owner.id]?.saveLoadPolicy!=='restart')));
}
export function liveParticleConfig(effect:ParticleEffect,variables:Record<string,unknown>){
    const config={...effect.config};
    for(const key of ['emitRate','wind','gravity','opacity'] as const){const id=effect.varBindings?.[key],value=id?Number(variables[id]):NaN;if(Number.isFinite(value))config[key]=value;}
    return normalizeParticles(config);
}
export function advanceParticleEffects(effects:Record<string,ParticleEffect>,elapsed:number,active:(owner:ParticleOwner)=>boolean,present:(owner:ParticleOwner)=>boolean){
    let changed=false;const next:typeof effects={};
    for(const [key,effect]of Object.entries(effects)){
        if(!modernParticles(effect.config)){next[key]=effect;continue;}
        if(!effect.owner||!present(effect.owner)){changed=true;continue;}
        const field=effect.fadingOut?'fadeRemainingMs':'remainingMs',remaining=effect[field];
        if(!active(effect.owner)||remaining===undefined){next[key]=effect;continue;}
        changed=true;const value=Math.max(0,remaining-Math.max(0,Math.min(250,elapsed)));
        if(value>0)next[key]={...effect,[field]:value};
    }
    return changed?next:effects;
}
export function validateSavedParticles(effects:Record<string,any>,project:Pick<VNProject,'scenes'> & Partial<Pick<VNProject,'uiScreens'>>){
    if(Object.values(effects).filter(e=>modernParticles(e?.config)).length>PARTICLE_LIMITS.emitters)throw Error('Invalid particle state');
    for(const effect of Object.values(effects))if(modernParticles(effect.config)){
        if(!effect.owner||!['scene','screen'].includes(effect.owner.kind)||typeof effect.owner.id!=='string'
            ||effect.owner.kind==='scene'&&!project.scenes[effect.owner.id])throw Error('Invalid particle owner');
        for(const key of Object.keys(particleRanges))if(effect.config[key]!==undefined&&!Number.isFinite(effect.config[key]))throw Error('Invalid particle value');
        if(!Array.isArray(effect.config.colors)||effect.config.colors.length>8||effect.config.colors.some((c:unknown)=>typeof c!=='string')||typeof effect.tag!=='string'||!Number.isFinite(effect.startTime))throw Error('Invalid particle definition');
        for(const key of ['duration','remainingMs','fadeRemainingMs','fadeOutDuration'])if(effect[key]!==undefined&&(!Number.isFinite(effect[key])||effect[key]<0))throw Error('Invalid particle clock');
        if(effect.config.burstCount!==undefined&&(!Number.isFinite(effect.config.burstCount)||effect.config.burstCount<0))throw Error('Invalid particle value');
        const sp=effect.sendProgress;
        if(sp!==undefined&&(!sp||typeof sp!=='object'||!Number.isFinite(sp.sent)||!Number.isFinite(sp.arrived)||sp.sent<0||sp.arrived<0||sp.arrived>sp.sent||(sp.fired!==undefined&&typeof sp.fired!=='boolean')))throw Error('Invalid particle progress');
    }
}
