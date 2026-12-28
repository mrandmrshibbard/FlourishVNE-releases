import React, { useMemo, useState } from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import type {TextSite} from '../features/localization/walkTranslatable';
import {ProjectProvider} from '../contexts/ProjectContext';
import {makePresentationReviewProject} from '../utils/uiPlaySample';
import {referenceReadiness} from '../utils/referenceReadiness';
import ReferencePreviewReview from './references/ReferencePreviewReview';
import LivePreview from './LivePreview';
import {useModalFocus} from './ui/useModalFocus';

export default function TranslationPlayTest({project,site,language,onClose}:{project:VNProject;site:TextSite;language:string;onClose:()=>void}) {
    const {t}=useTranslation('components');
    const [accepted,setAccepted]=useState(false);
    const sample=useMemo(()=>makePresentationReviewProject(project,true,`translation-test:${project.id}:${crypto.randomUUID()}`),[]);
    const issues=useMemo(()=>referenceReadiness(sample),[sample]);
    const startAt=site.path[0]==='scenes'&&site.path[2]==='commands'?{sceneId:String(site.path[1]),index:Number(site.path[3])}:null;
    const startScreenId=site.path[0]==='uiScreens'?String(site.path[1]):null;
    const dialogRef=useModalFocus(!issues.length || accepted,onClose);
    if(issues.length&&!accepted)return <ReferencePreviewReview project={sample} issues={issues} startAt={startAt} onCancel={onClose} onContinue={()=>setAccepted(true)}/>;
    return createPortal(<div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t('f10.translationTest','Translation play test')} className="fixed inset-0 z-[50001] bg-slate-950 flex flex-col">
        <div className="p-2 flex gap-3 text-sm"><button onClick={onClose}>{t('f10.backReview','Back to translation review')}</button><span>{t('f10.translationTestHelp','Testing {{language}} with starting values in a separate player profile. Missing translations use the source text.',{language})}</span></div>
        <div className="relative flex-1 min-h-0" style={{contain:'layout paint'}}><ProjectProvider key={sample.id} initialProject={sample} authoring={false}><LivePreview previewLanguage={language} startAt={startAt} startScreenId={startScreenId} hideCloseButton onClose={onClose}/></ProjectProvider></div>
    </div>,document.body);
}
