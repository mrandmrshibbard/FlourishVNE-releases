import React,{useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import type {ValidationIssue} from '../../utils/buildValidator';
import {inventoryProjectReferences,pathKey} from '../../utils/projectReferences';
import {readinessMessage,referenceLocation,openReferenceLocation,setupMessage} from '../../utils/referencePresentation';
export default function BuildIssueSummary({project,issue,onClose}:{project:VNProject;issue:ValidationIssue;onClose:()=>void}){
 const {t}=useTranslation('ui'),path=(issue as any).referencePath;
 const ref=useMemo(()=>Array.isArray(path)?inventoryProjectReferences(project).references.find(r=>pathKey(r.path)===pathKey(path)):undefined,[project,path]);
 return <div className="text-sm my-2"><p>{Array.isArray(path)?readinessMessage(issue as any,ref,t):setupMessage(issue.message,t)}</p>{Array.isArray(path)?<button className="underline text-left" onClick={()=>openReferenceLocation(path,onClose)}>{t('clarity.buildIssue.show','Show in editor')}: {referenceLocation(project,path,t)}</button>:issue.location&&<p>{issue.location}</p>}<details className="mt-1"><summary>{t('clarity.details','Technical details')}</summary><p className="break-all">{issue.message}</p><p className="break-all">{issue.location}</p></details></div>;
}
