import React,{useMemo} from 'react';
import {useTranslation} from 'react-i18next';
import {useProject} from '../../contexts/ProjectContext';
import {referenceReadiness} from '../../utils/referenceReadiness';
import {inventoryProjectReferences,pathKey} from '../../utils/projectReferences';
import {referenceLocation,openReferenceLocation,setupMessage} from '../../utils/referencePresentation';
import AuthoringValuePreview from '../AuthoringValuePreview';
import {repairOrphanBranchMarkers} from '../../utils/itemVariableMigration';
export default function ReferenceStructureReport({onClose}:{onClose:()=>void}){
 const {t}=useTranslation('ui'),{project,dispatch}=useProject();
 const {issues,repair,count}=useMemo(()=>{
  const referencePaths=new Set(inventoryProjectReferences(project).references.filter(r=>r.status==='missing'||r.status==='ambiguous').map(r=>pathKey(r.path)));
  const issues=referenceReadiness(project).filter(i=>!referencePaths.has(pathKey(i.referencePath)));
  const scenes=repairOrphanBranchMarkers(project).scenes;
  const events=repairOrphanBranchMarkers({...project,scenes:project.commonEvents as any}).scenes;
  const repair={...project,scenes,commonEvents:events as any};
  const length=(p:typeof project)=>([...Object.values(p.scenes??{}),...Object.values(p.commonEvents??{})] as {commands?:unknown}[]).reduce<number>((sum,o)=>sum+Object.values(o.commands??{}).length,0);
  return {issues,repair,count:length(repair)-length(project)};
 },[project]);
 if(!issues.length)return null;
 return <section className="border rounded p-3 my-3 text-sm"><h3 className="font-semibold">{t('clarity.structure.title','Story setup checks')}</h3><ul className="max-h-48 overflow-auto">{issues.map((i,n)=><li className="py-2" key={n}><span>{setupMessage(i.message,t)}</span>{' '}<button className="underline" onClick={()=>{openReferenceLocation(i.referencePath,onClose);}}>{t('clarity.structure.open','Show in editor')}: {referenceLocation(project,i.referencePath,t)}</button></li>)}</ul>{count>0&&<details className="mt-3"><summary>{t('clarity.structure.review','Review branches with a missing End Branch command')}</summary><p className="my-2">{t('clarity.structure.effect','This adds an End Branch right after each branch that has no end. The new branch is empty — your story commands stay outside it, so afterwards choose which commands belong inside. It won’t guess your story routes or fix every branch problem. You can undo it.')}</p><details className="my-3"><summary>{t('clarity.structure.compare','Compare command order before and after')}</summary>{(['scenes','commonEvents'] as const).flatMap(root=>Object.entries<any>(project[root]??{}).filter(([id,owner])=>Object.values(owner.commands??{}).length!==Object.values(repair[root]?.[id]?.commands??{}).length).map(([id,owner])=><section className="border rounded p-3 my-2" key={root+id}><h4>{referenceLocation(project,[root,id],t)}</h4><div className="grid sm:grid-cols-2 gap-3"><div><h5>{t('clarity.structure.before','Before')}</h5><AuthoringValuePreview project={project} value={Object.values(owner.commands??{})}/></div><div><h5>{t('clarity.structure.after','After adding the ending')}</h5><AuthoringValuePreview project={repair} value={Object.values(repair[root]?.[id]?.commands??{})}/></div></div></section>))}</details><button className="border rounded p-2" onClick={()=>dispatch({type:'APPLY_PROJECT_TRANSACTION',payload:{label:'Insert missing branch endings',guard:{projectId:project.id,path:[],value:project},actions:[{type:'UPDATE_PROJECT',payload:repair}]}})}>{t('clarity.structure.apply','Add the missing End Branch commands')} ({count})</button></details>}</section>;
}
