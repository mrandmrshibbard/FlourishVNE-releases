import {useParticleMotion} from '../pointer-feedback/preferences';
import React,{createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {drawParticles} from './draw';
import {sceneCharacterZ,sceneOverlayZ,screenElementZ} from '../screen/stacking';
import {ParticleBudget,ParticleEmitter,particlePulse,type ParticleEllipse,type ParticleWorld} from './simulation';
import {lightRegistry,rgbOf,type ScreenLight} from '../lighting/characterLighting';
import {ParticleImageCache} from './images';
import {startFromConfig} from './characterSpot';
import {liveParticleConfig,modernParticles,particleOwnerKey,PARTICLE_LIMITS,type ParticleEffect,type ParticleOwner} from './model';

export interface Environment {
    onArrive?:(effectId:string,effect:ParticleEffect,count:number,all:boolean)=>void;
    onSendProgress?:(effectId:string,effect:ParticleEffect,progress:{sent:number;arrived:number;fired?:boolean})=>void;
   feedbackCanvas?:boolean;motionScale:number;effects:Record<string,ParticleEffect>;variables:Record<string,unknown>;resolution:{width:number;height:number};resolve:(id:string|null,type:'image')=>string|null;active:(owner:ParticleOwner)=>boolean;diagnostic?:(message:string)=>void;cache:ParticleImageCache;budget:ParticleBudget}
export const ParticleContext=createContext<Environment|null>(null);
export function useParticleForeground(enabled=true){
    const [focused,setFocused]=useState(()=>document.hasFocus()&&!document.hidden);
    useEffect(()=>{if(!enabled)return;let windowFocused=document.hasFocus();setFocused(windowFocused&&!document.hidden);
        const blur=()=>{windowFocused=false;setFocused(false);},focus=()=>{windowFocused=true;setFocused(!document.hidden);},visibility=()=>setFocused(windowFocused&&!document.hidden);
        window.addEventListener('blur',blur);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',visibility);
        return()=>{window.removeEventListener('blur',blur);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',visibility);};},[enabled]);
    return focused;
}
export function ParticleEnvironment({children,motion,...value}:Omit<Environment,'cache'|'budget'|'motionScale'>&{children:React.ReactNode;key?:string|number;motion?:import('../pointer-feedback/model').FeedbackPreferences['particleMotion']}){
    const motionScale=useParticleMotion(motion);
    const cache=useMemo(()=>new ParticleImageCache(),[]),budget=useMemo(()=>new ParticleBudget(),[]);
    useEffect(()=>()=>cache.dispose(),[cache]);
    return <ParticleContext.Provider value={{...value,cache,budget,motionScale}}>{children}</ParticleContext.Provider>;
}
export const WEAVE_BACK_Z=sceneCharacterZ(0)-1,WEAVE_FRONT_Z=sceneCharacterZ(0)+1;
export const WEAVE_BACK_CUE={sizeScale:.8,alphaScale:.75};
export function ParticleSurface({owner,effects:override,active=true}:{owner:ParticleOwner;effects?:Record<string,ParticleEffect>;active?:boolean}){
    const env=useContext(ParticleContext) as Environment|null;if(!env||env.motionScale===0)return null;
    const groups=new Map<string,{z:number;backZ?:number;effects:Record<string,ParticleEffect>}>();
    for(const [id,entry]of Object.entries(override??env.effects))if(modernParticles(entry.config)&&entry.owner&&particleOwnerKey(entry.owner)===particleOwnerKey(owner)){
        const original=liveParticleConfig(entry,env.variables),config={...original,emitRate:original.emitRate*env.motionScale,...(original.burstCount?{burstCount:Math.max(1,Math.round(original.burstCount*env.motionScale))}:{})},layer=config.layer??2;
        const weave=owner.kind==='scene'&&!!config.weave,z=owner.kind==='scene'?sceneOverlayZ(layer):screenElementZ(layer),key=(weave?'w':'')+layer;
        if(!groups.has(key))groups.set(key,weave?{z:Math.max(z,WEAVE_FRONT_Z),backZ:WEAVE_BACK_Z,effects:{}}:{z,effects:{}});
        groups.get(key)!.effects[id]={...entry,config};
    }
    return <>{[...groups].map(([key,g])=><ParticleCanvas key={key} effects={g.effects} env={env} active={active&&env.active(owner)} layer={g.z} backLayer={g.backZ} owner={owner}/>)}</>;
}
function ParticleCanvas({effects,env,active,layer,backLayer,owner}:{effects:Record<string,ParticleEffect>;env:Environment;active:boolean;layer:number;backLayer?:number;owner:ParticleOwner;key?:string|number}){
    const canvas=useRef<HTMLCanvasElement>(null),backCanvas=useRef<HTMLCanvasElement>(null),emitters=useRef(new Map<string,{identity:string;emitter:ParticleEmitter;firedAll?:boolean;reported?:string}>()),latest=useRef({effects,env});latest.current={effects,env};
    const [size,setSize]=useState({width:0,height:0,logicalWidth:env.resolution.width,logicalHeight:env.resolution.height}),[revision,setRevision]=useState(0);
    const urls=JSON.stringify([...new Set(Object.values(effects).filter(e=>e.config.shape==='custom').map(e=>env.resolve(e.config.customImageId??null,'image')??'').filter(Boolean))].sort());
    const signature=JSON.stringify(Object.entries(effects).map(([id,e])=>[id,e.instanceId,e.startTime,e.config,e.fadingOut,e.fadeOutDuration]));
    const pixelLimit=PARTICLE_LIMITS.canvasPixels/Math.max(1,Object.values(env.effects).filter(e=>modernParticles(e.config)).length+(env.feedbackCanvas?1:0));
    useEffect(()=>{
        const root=canvas.current?.parentElement;if(!root)return;
        const update=()=>{const style=getComputedStyle(root),viewport=root.closest<HTMLElement>('[data-vn-play-root]'),vs=viewport&&getComputedStyle(viewport),width=parseFloat(style.width)||root.clientWidth,height=parseFloat(style.height)||root.clientHeight;
            setSize({width,height,logicalWidth:env.resolution.width*(viewport?width/(parseFloat(vs!.width)||width):1),logicalHeight:env.resolution.height*(viewport?height/(parseFloat(vs!.height)||height):1)});};
        update();const observer=new ResizeObserver(update);observer.observe(root);if(root.closest('[data-vn-play-root]'))observer.observe(root.closest('[data-vn-play-root]')!);
        return()=>observer.disconnect();
    },[env.resolution.width,env.resolution.height]);
    useEffect(()=>{const unsubscribe=env.cache.subscribe(()=>setRevision(n=>n+1)),release=(JSON.parse(urls) as string[]).map(url=>env.cache.acquire(url));return()=>{unsubscribe();release.forEach(fn=>fn());};},[env.cache,urls]);
    const reported=useRef(new Set<string>());
    useEffect(()=>{
        for(const effect of Object.values(effects))if(effect.config.shape==='custom'&&!env.resolve(effect.config.customImageId??null,'image')){const key='missing:'+effect.config.customImageId;if(!reported.current.has(key)){reported.current.add(key);env.diagnostic?.('missing');}}
        for(const url of JSON.parse(urls)){const status=env.cache.entries.get(url)?.status;if(status&&status!=='ready'&&status!=='loading'&&!reported.current.has(url+status)){reported.current.add(url+status);env.diagnostic?.(status);}}
    },[revision,urls,env]);
    useEffect(()=>{
        const records=emitters.current;
        for(const [id,record]of records)if(!effects[id]||record.identity!==(effects[id].instanceId??String(effects[id].startTime))){record.emitter.dispose();records.delete(id);}
        for(const [id,effect]of Object.entries(effects))if(!records.has(id)){
            const emitter=new ParticleEmitter(env.budget);if(effect.fadingOut&&effect.fadeRemainingMs!==undefined)emitter.fade=Math.min(1,effect.fadeRemainingMs/(Math.max(.001,effect.fadeOutDuration??1)*1000));
            emitter.restoreSend(effect.sendProgress,effect.config);
            records.set(id,{identity:effect.instanceId??String(effect.startTime),emitter,firedAll:!!effect.sendProgress?.fired,reported:effect.sendProgress?JSON.stringify([effect.sendProgress.sent,effect.sendProgress.arrived,!!effect.sendProgress.fired]):undefined});
        }
    },[signature,env.budget]);
    useEffect(()=>()=>{emitters.current.forEach(r=>r.emitter.dispose());emitters.current.clear();},[]);
    const sizeRef=useRef(size);sizeRef.current=size;
    const behindRef=useRef(false);behindRef.current=owner.kind==='scene'&&layer<sceneCharacterZ(0);
    useEffect(()=>lightRegistry.add(emitters,()=>canvas.current,()=>{
        const el=canvas.current,sz=sizeRef.current;if(!el||!sz.logicalWidth)return [];
        const r=el.getBoundingClientRect(),kx=r.width/sz.logicalWidth,ky=r.height/sz.logicalHeight,out:ScreenLight[]=[];
        for(const [id,record]of emitters.current){const config=latest.current.effects[id]?.config;if(!config?.lightCharacters)continue;
            const all=record.emitter.particles,ps=all.length<=64?all:[...all].sort((a,b)=>(a.seed??0)-(b.seed??0)).slice(0,64);
            const reach=(config.lightReach??10)/100*Math.min(r.width,r.height),strength=config.lightStrength??.6;
            for(const p of ps){const fadeIn=Math.min(1,(p.maxLife-p.life)/.4),fadeOut=p.send?1:Math.min(1,p.life/.6);
                const alpha=strength*p.opacity*Math.max(0,Math.min(fadeIn,fadeOut))*particlePulse(p,config)*record.emitter.fade;
                if(alpha>.004)out.push({x:r.left+p.x*kx,y:r.top+p.y*ky,reach,rgb:rgbOf(p.color),alpha,...(p.back||!config.weave&&behindRef.current?{behind:true}:{})});}
        }
        return out;
    }),[]);
    useEffect(()=>{
        const el=canvas.current,ctx=el?.getContext('2d');if(!el||!ctx||!size.width||!size.height)return;
        const dpr=Math.min(2,window.devicePixelRatio||1,4096/size.width,4096/size.height,Math.sqrt(pixelLimit/(size.width*size.height)));el.width=Math.max(1,Math.floor(size.width*dpr));el.height=Math.max(1,Math.floor(size.height*dpr));
        ctx.setTransform(el.width/size.logicalWidth,0,0,el.height/size.logicalHeight,0,0);
        const backEl=backCanvas.current,backCtx=backEl?.getContext('2d')??null;
        if(backEl&&backCtx){backEl.width=el.width;backEl.height=el.height;backCtx.setTransform(el.width/size.logicalWidth,0,0,el.height/size.logicalHeight,0,0);}
        let frame=0,last=performance.now();
        const ellipseOf=(target:Element,r:DOMRect,inset?:{left:number;top:number;right:number;bottom:number}):ParticleEllipse|null=>{
            const b=target.getBoundingClientRect();if(!b.width||!b.height)return null;
            const box=inset??{left:0,top:0,right:0,bottom:0},left=b.left+b.width*box.left,right=b.right-b.width*box.right,top=b.top+b.height*box.top,bottom=b.bottom-b.height*box.bottom;
            const kx=size.logicalWidth/r.width,ky=size.logicalHeight/r.height;
            return {cx:((left+right)/2-r.left)*kx,cy:((top+bottom)/2-r.top)*ky,rx:Math.max(1,(right-left)/2*kx),ry:Math.max(1,(bottom-top)/2*ky)};
        };
        const characterBox=(e:Element)=>{try{const v=e.getAttribute('data-vn-content-box');if(v)return JSON.parse(v);}catch{}return {left:.24,top:.02,right:.24,bottom:0};};
        const worldFor=(config:import('../scene/types').VNParticleConfig):ParticleWorld|undefined=>{
            if(!config.sendTo&&!config.aroundCharacters)return undefined;
            const root=el.closest('[data-vn-play-root]')??el.parentElement;if(!root)return undefined;const r=el.getBoundingClientRect();if(!r.width||!r.height)return undefined;
            const world:ParticleWorld={};
            if(config.sendTo){const t=config.sendTo,sel=t.kind==='character'?'[data-vn-character="'+CSS.escape(t.id)+'"]':t.kind==='picture'?'[data-vn-image-command="'+CSS.escape(t.id)+'"]':'[data-vn-hotspot-command="'+CSS.escape(t.id)+'"]';
                const target=root.querySelector(sel);world.target=target?ellipseOf(target,r,t.kind==='character'?characterBox(target):undefined):null;}
            if(config.aroundCharacters)world.obstacles=[...root.querySelectorAll('[data-vn-character]')].map(c=>ellipseOf(c,r,characterBox(c))).filter((e):e is ParticleEllipse=>!!e);
            return world;
        };
        const draw=(now:number,advance:boolean)=>{
            const dt=advance?Math.max(0,(now-last)/1000):0;last=now;ctx.clearRect(0,0,size.logicalWidth,size.logicalHeight);backCtx?.clearRect(0,0,size.logicalWidth,size.logicalHeight);let moving=false,count=0;
            for(const [id,record]of emitters.current){const effect=latest.current.effects[id];if(!effect)continue;const config=effect.config,url=config.shape==='custom'?latest.current.env.resolve(config.customImageId??null,'image')??'':'';
                const cached=url?env.cache.entries.get(url):undefined,loading=cached?.status==='loading';
                const image=config.shape==='custom'&&url?env.cache.get(url):undefined;
                const available=config.shape!=='custom'||!!image||!loading&&config.missingImage==='circle';
                const from=config.startFrom?startFromConfig(config,el.closest('[data-vn-play-root]')??el.parentElement??document,el.getBoundingClientRect()):config;
                if(advance){
                    const arrivedNow=record.emitter.step(dt,available?from:{...from,emitRate:0,sendCount:undefined,burstCount:undefined},size.logicalWidth,size.logicalHeight,!!effect.fadingOut,effect.fadeOutDuration,worldFor(config));
                    if(effect.arriveActions?.length){
                        if(effect.arrive==='each'&&arrivedNow>0)latest.current.env.onArrive?.(id,effect,arrivedNow,false);
                        else if(effect.arrive!=='each'&&!record.firedAll&&record.emitter.allArrived()){record.firedAll=true;latest.current.env.onArrive?.(id,effect,record.emitter.sent,true);}
                    }
                    if(config.sendTo){const e=record.emitter,key=JSON.stringify([e.sent,e.arrived,!!record.firedAll]);
                        if(key!==record.reported&&(e.sent>0||record.reported!==undefined)){record.reported=key;latest.current.env.onSendProgress?.(id,effect,{sent:e.sent,arrived:e.arrived,...(record.firedAll?{fired:true}:{})});}}
                }
                moving ||= record.emitter.needsFrame(available?config:{...config,emitRate:0},!!effect.fadingOut);
                const onDiagnostic=(code:string)=>{if(!reported.current.has('tint-limit')){reported.current.add('tint-limit');env.diagnostic?.(code);}};
                if(config.weave&&backCtx){
                    drawParticles(backCtx,record.emitter,config,env.cache,url,onDiagnostic,{only:p=>!!p.back,...WEAVE_BACK_CUE});
                    drawParticles(ctx,record.emitter,config,env.cache,url,onDiagnostic,{only:p=>!p.back});
                }else drawParticles(ctx,record.emitter,config,env.cache,url,onDiagnostic);
                count+=record.emitter.particles.length;
            }
            ctx.globalCompositeOperation='source-over';if(backCtx)backCtx.globalCompositeOperation='source-over';el.dataset.particleCount=String(count);
            if(advance&&moving)frame=requestAnimationFrame(now=>draw(now,true));
        };
        draw(last,false);if(active)frame=requestAnimationFrame(now=>draw(now,true));
        return()=>cancelAnimationFrame(frame);
    },[size,active,signature,revision,env.cache,pixelLimit,backLayer]);
    const canvasStyle=(z:number):React.CSSProperties=>({position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:z});
    return <>
        <canvas ref={canvas} data-particle-layer={layer} data-particle-owner={particleOwnerKey(owner)} aria-hidden="true" style={canvasStyle(layer)}/>
        {backLayer!==undefined&&<canvas ref={backCanvas} data-particle-layer={backLayer} data-particle-back="" data-particle-owner={particleOwnerKey(owner)} aria-hidden="true" style={canvasStyle(backLayer)}/>}
    </>;
}
