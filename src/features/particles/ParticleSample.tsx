import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import type {VNParticleConfig} from '../scene/types';
import {ParticleSystem} from '../../components/live-preview/ParticleSystem';
import EditorPreviewExit from '../../components/EditorPreviewExit';
import {useModalFocus} from '../../components/ui/useModalFocus';
import {ParticleEnvironment,ParticleSurface,useParticleForeground} from './ParticleSurface';
import {modernParticles,type ParticleEffect} from './model';
import {particleImageUrl,particleButtonClass} from './ParticleFields';

export default function ParticleSample({project,config,onClose}:{project:VNProject;config:VNParticleConfig;onClose:()=>void}){
    const {t}=useTranslation('ui'),focus=useModalFocus(true,onClose),frame=useRef<HTMLDivElement>(null),[paused,setPaused]=useState(false),[revision,setRevision]=useState(0),[message,setMessage]=useState(''),[full,setFull]=useState<Element|null>(document.fullscreenElement),[size,setSize]=useState({width:640,height:360});
    const foreground=useParticleForeground(),label=(key:string)=>t('particleLibrary.'+key),resolution=project.gameResolution??{width:1920,height:1080};
    useEffect(()=>{const element=frame.current;if(!element)return;const observer=new ResizeObserver(()=>setSize({width:element.clientWidth,height:element.clientHeight}));observer.observe(element);return()=>observer.disconnect();},[]);
    useEffect(()=>{const change=()=>setFull(document.fullscreenElement);document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change);},[]);
    const sampleConfig=config.startFrom?{...config,startFrom:undefined,emitterX:50,emitterY:35,emitterWidth:(config.startFrom.spreadX??0)*.15,emitterHeight:(config.startFrom.spreadY??0)*.5}:config;
    const effects=useMemo<Record<string,ParticleEffect>>(()=>({sample:{tag:'sample',instanceId:String(revision),owner:{kind:'scene',id:'sample'},config:structuredClone(sampleConfig),duration:0,startTime:0}}),[config,revision]);
    const reset=()=>{setPaused(false);setRevision(n=>n+1);setMessage('');};
    const toolbar=<div data-particle-preview-controls style={{position:'fixed',left:12,top:12,zIndex:2147483646,background:'#172033',color:'#fff',padding:10,border:'2px solid white',borderRadius:8}}><div className="flex gap-2">
        <button type="button" className={particleButtonClass} onClick={()=>setPaused(v=>!v)}>{label(paused?'resume':'pause')}</button>
        <button type="button" className={particleButtonClass} onClick={reset}>{label('restart')}</button><button type="button" className={particleButtonClass} onClick={reset}>{label('reset')}</button>
        <button type="button" className={particleButtonClass} onClick={()=>document.fullscreenElement?void document.exitFullscreen():void frame.current?.requestFullscreen()}>{label('fullscreen')}</button>
    </div>{message&&<p role="status">{label(message)}</p>}</div>;
    return createPortal(<div ref={focus} role="dialog" aria-modal="true" aria-label={label('try')} data-particle-sample style={{position:'fixed',inset:0,zIndex:2147483600,background:'#0b1020',display:'flex',alignItems:'center',justifyContent:'center',paddingTop:70}}>
        <div ref={frame} data-vn-play-root style={{position:'relative',isolation:'isolate',background:'#26334a',width:`min(100vw, calc((100vh - 90px) * ${resolution.width/resolution.height}))`,aspectRatio:`${resolution.width}/${resolution.height}`,overflow:'hidden'}}>
            {modernParticles(config)?<ParticleEnvironment motion="full" key={revision} effects={effects} variables={{}} resolution={resolution} resolve={id=>particleImageUrl(project,id)} active={()=>!paused&&foreground} diagnostic={setMessage}><ParticleSurface owner={{kind:'scene',id:'sample'}}/></ParticleEnvironment>
                :<ParticleSystem key={revision} effects={effects} width={size.width} height={size.height} active={!paused&&foreground}/>}
        </div>
        {full?createPortal(toolbar,full):toolbar}<EditorPreviewExit onClose={onClose} within={focus} label={label('exit')}/>
    </div>,document.body);
}
