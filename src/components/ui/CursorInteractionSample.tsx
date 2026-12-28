import {ParticleEnvironment} from '../../features/particles/ParticleSurface';
import {PointerFeedbackSurface} from '../../features/pointer-feedback/PointerFeedbackSurface';
import {FeedbackTarget} from '../../features/pointer-feedback/activation';
import {particleImageUrl} from '../../features/particles/ParticleFields';
import React,{useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import {buildCursorValue,dialogueCursorValue,resolveCursorAssetUrl} from '../../utils/cursorStyle';
import {resolveFieldUrl} from '../../utils/assetStore';

export default function CursorInteractionSample({project}:{project:VNProject}){
    const {t}=useTranslation('ui'),[values,setValues]=useState<Record<string,string>>({}),[dragging,setDragging]=useState(false),[paused,setPaused]=useState(false),[restart,setRestart]=useState(0);
    const cursors=project.ui.cursors;
    useEffect(()=>{let cancelled=false;Promise.all((['normal','hand','drag'] as const).map(async key=>{
        const slot=cursors?.[key],url=resolveCursorAssetUrl(project,slot?.image),fallback=key==='normal'?'default':key==='hand'?'pointer':'grab';
        return ['--vn-cursor-'+key,url?await buildCursorValue(resolveFieldUrl(project.id,url),slot?.size,slot?.hotPreset,slot?.hotX,slot?.hotY,fallback):fallback];
    })).then(entries=>{if(!cancelled)setValues(Object.fromEntries(entries));});return()=>{cancelled=true;};},[cursors,project.images,project.backgrounds,project.id]);
    return <><p>{t('f10.cursorSample','Try your pointers here. Hover each area; hold the drag sample to test grabbing. This does not change your game.')}</p><div className="flex gap-2 mb-2"><button className="border rounded px-3 py-2 bg-[var(--bg-tertiary)]" type="button" onClick={()=>setPaused(!paused)}>{t('pointerFeedback.'+(paused?'resume':'pause'))}</button><button className="border rounded px-3 py-2 bg-[var(--bg-tertiary)]" type="button" onClick={()=>setRestart(n=>n+1)}>{t('pointerFeedback.restart')}</button></div><ParticleEnvironment feedbackCanvas motion="full" effects={{}} variables={{}} resolution={project.gameResolution??{width:1920,height:1080}} resolve={id=>particleImageUrl(project,id)} active={()=>!paused}><div data-vn-surface style={{...values,position:'relative',overflow:'hidden',width:'100%',aspectRatio:`${project.gameResolution?.width??1920}/${project.gameResolution?.height??1080}`} as React.CSSProperties} className="border rounded">
        <PointerFeedbackSurface key={restart} project={project} settings={{sfxVolume:.8,particleMotion:'full'}} resolveAudio={id=>resolveFieldUrl(project.id,project.audio[id]?.audioUrl)} active={!paused} menu={false} owner="sample" sample/>
        <div className="absolute inset-0 grid grid-cols-2 gap-2 p-2" style={{zIndex:2}}>
        <div style={{cursor:'var(--vn-cursor-normal, default)'}}> {t('f10.cursorNormal','Normal area')}</div>
        <FeedbackTarget><button className="border rounded px-3 py-2 bg-[var(--bg-tertiary)]" type="button" style={{cursor:'var(--vn-cursor-hand, pointer)'}}>{t('f10.cursorButton','Clickable button')}</button></FeedbackTarget>
        <FeedbackTarget><div style={{cursor:dialogueCursorValue(cursors?.dialogueAdvance)}}>{t('f10.cursorDialogue','Dialogue waiting for a click')}</div></FeedbackTarget>
        <button className="border rounded px-3 py-2 bg-[var(--bg-tertiary)]" type="button" data-feedback-exclude onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setDragging(true);}} onPointerUp={()=>setDragging(false)} onLostPointerCapture={()=>setDragging(false)} style={{cursor:dragging?'var(--vn-cursor-drag, grabbing)':'var(--vn-cursor-drag, grab)'}}>{t('f10.cursorDrag','Hold to try dragging')}</button>
        </div>
    </div></ParticleEnvironment></>;
}
