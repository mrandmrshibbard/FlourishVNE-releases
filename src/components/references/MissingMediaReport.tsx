import React,{useState,useEffect} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../../types/project';
import {readMissingMedia} from '../../utils/missingMediaReport';
import {inventoryProjectReferences,pathKey} from '../../utils/projectReferences';
import {definitionLabel,referenceLocation,openReferenceLocation} from '../../utils/referencePresentation';
import {refToRelPath} from '../../utils/assetStore';
export default function MissingMediaReport({project,onClose}:{project:VNProject;onClose:()=>void}){
 const {t}=useTranslation('ui'),[report,setReport]=useState(()=>readMissingMedia(project.id));
 useEffect(()=>{const read=()=>setReport(readMissingMedia(project.id));read();window.addEventListener('flourish:missing-media',read);window.addEventListener('storage',read);return()=>{window.removeEventListener('flourish:missing-media',read);window.removeEventListener('storage',read);};},[project.id]);
 if(!report?.paths.length)return null;const index=inventoryProjectReferences(project);
 return <section className="border border-amber-500 rounded p-3 mb-4 text-sm"><h3 className="font-semibold">{t('clarity.media.title','Some media files were missing when you last saved')}</h3><p className="my-2">{new Date(report.recordedAt).toLocaleString()}. {t('clarity.media.help','Find the item below, choose its replacement file, then save your project again. This list describes the last save; saving again checks whether the files are now included.')}</p><ul className="max-h-64 overflow-auto">{report.paths.map((path,i)=>{
  const refs=index.references.filter(r=>r.encoding==='media'&&(refToRelPath(r.value)===path||r.value===path||Array.isArray(report.sources)&&report.sources.some(s=>s?.archivePath===path&&Array.isArray(s.referencePath)&&pathKey(s.referencePath)===pathKey(r.path)&&s.sourceValue===r.value)));
  const owners=refs.map(ref=>index.definitions.filter(d=>d.path.length&&d.path.every((k,n)=>ref.path[n]===k)).sort((a,b)=>b.path.length-a.path.length)[0]).filter(Boolean);
  return <li key={path} className="border-t py-3"><h4 className="font-medium">{owners.length?[...new Set(owners.map(owner=>definitionLabel(project,owner,t)))].join('; '):`${t('clarity.media.unmatched','Previously missing file')} ${i+1}`}</h4>{refs.map(ref=><div className="my-1" key={pathKey(ref.path)}><p>{referenceLocation(project,ref.path,t)}</p><button className="underline" onClick={()=>openReferenceLocation(ref.path,onClose)}>{t('clarity.media.locate','Show item to replace its file')}</button></div>)}{!refs.length&&<p>{t('clarity.media.changed','Your current project no longer points to this file. You may already have replaced or removed it. Save again to check.')}</p>}<details className="mt-2"><summary>{t('clarity.details','Technical details')}</summary><p className="break-all">{path}</p></details></li>;
 })}</ul></section>;
}
