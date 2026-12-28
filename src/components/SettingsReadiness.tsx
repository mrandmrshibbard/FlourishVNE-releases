import React from 'react';
import {inventoryProjectReferences} from '../utils/projectReferences';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {referenceReadiness} from '../utils/referenceReadiness';
import {referenceLocation,readinessMessage,openReferenceLocation} from '../utils/referencePresentation';
export default function SettingsReadiness({project}:{project:VNProject}){
    const {t}=useTranslation('settings');
    const refs=inventoryProjectReferences(project).references;
    const issues=referenceReadiness(project).filter(i=>['ui','cgGallery','musicGallery','chapters','dayNightCycle','gameResolution','fonts','localization'].includes(String(i.referencePath?.[0])));
    if (issues.length === 0) return null;
    return <details className="m-4 p-3 border border-slate-600 rounded text-sm"><summary>{t('f08.readiness.title','Settings check: {{count}} items to review',{count:issues.length})}</summary>{issues.length===0?<p>{t('f08.readiness.clear','No missing Settings links or invalid values were found. Use the player tests to check how your design behaves.')}</p>:<ul className="space-y-2">{issues.map((issue,i)=><li key={i}><strong>{referenceLocation(project,issue.referencePath??[],t)}</strong>: {readinessMessage(issue,refs.find(r=>JSON.stringify(r.path)===JSON.stringify(issue.referencePath)),t)} {issue.referencePath&&<button className="underline" onClick={()=>openReferenceLocation(issue.referencePath!,()=>{})}>{t('f08.readiness.open','Open this setting')}</button>}</li>)}</ul>}</details>;
}
