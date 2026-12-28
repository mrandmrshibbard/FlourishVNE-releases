import React,{useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {ProjectProvider} from '../contexts/ProjectContext';
import {makePresentationReviewProject} from '../utils/uiPlaySample';
import LivePreview from './LivePreview';
import {useModalFocus} from './ui/useModalFocus';
import {XMarkIcon} from './icons';

export function settingsTestProfile(projectId:string,fresh=false):string{
    const key=`flourish:settingsTestProfile:${projectId}`;
    let id:string|null=null;try{id=localStorage.getItem(key);}catch{}
    const prefix=`settings-test:${projectId}:`;
    if(fresh||!id?.startsWith(prefix)){id=prefix+crypto.randomUUID();try{localStorage.setItem(key,id);}catch{}}
    return id!;
}
export async function resetSettingsTestPreferences(projectId:string){
    const id=settingsTestProfile(projectId);
    for(const key of [`vn-game-settings-${id}`,`flourish:gameLanguage:${id}`]){
        await (window as any).electronAPI?.storage?.removeItem?.(key);
        localStorage.removeItem(key);
    }
}
export default function SettingsPlayTest({project,screenId,onUpdate}:{project:VNProject;screenId?:string|null;onUpdate?:(patch:Partial<VNProject>)=>void}){
    const {t}=useTranslation('settings'),[sample,setSample]=useState<VNProject|null>(null),[notice,setNotice]=useState('');
    const closeTest=()=>setSample(null);
    const dialogRef=useModalFocus(!!sample,closeTest);
    const run=(fresh:boolean)=>{
        const p=makePresentationReviewProject(project,true,settingsTestProfile(project.id,fresh));
        p.id=settingsTestProfile(project.id);
        setSample(p);
    };
    return <div className="rounded border border-slate-600 p-3 space-y-2 text-sm">
        <p>{t('f08.test.help','Play your game as a test player. A fresh player starts with your defaults; a returning player remembers choices from earlier tests. Your normal saves aren’t affected.')}</p>
        <div className="flex flex-wrap gap-3"><button className="underline" onClick={()=>run(true)}>{t('f08.test.fresh','Test as a fresh player')}</button><button className="underline" onClick={()=>run(false)}>{t('f08.test.returning','Test as a returning player')}</button><button className="underline" onClick={()=>{void resetSettingsTestPreferences(project.id).then(()=>setNotice(t('f08.test.resetDone','Only this test profile’s volume, text, auto/skip and language preferences were reset.'))).catch(()=>setNotice(t('f08.test.resetFailed','The test preferences could not be reset. Try a fresh player instead.')));}}>{t('f08.test.reset','Reset this test’s preferences')}</button></div>
        {notice&&<p role="status">{notice}</p>}
        {sample&&createPortal(
            <div ref={dialogRef} className="fixed inset-0 z-[10004] bg-slate-950 flex flex-col" role="dialog" aria-modal="true" aria-label={t('f08.test.title','Settings play test')}>
                <div className="relative z-10 shrink-0 flex justify-end p-2 border-b border-slate-700">
                    <button type="button" className="flex items-center gap-2 rounded px-3 py-2 text-white bg-slate-800 hover:bg-slate-700" onClick={closeTest}>
                        {t('f08.test.close','Back to Settings')}<XMarkIcon className="w-6 h-6" aria-hidden="true"/>
                    </button>
                </div>
                <div className="relative min-h-0 flex-1" style={{contain:'layout paint'}}>
                    <ProjectProvider key={sample.id} initialProject={sample} authoring={false}>
                        <LivePreview hideCloseButton previewStartup="player" startScreenId={screenId} onClose={closeTest}/>
                    </ProjectProvider>
                </div>
            </div>,document.body)}
    </div>;
}
