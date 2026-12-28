import React,{useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {commandDescription,definitionLabel} from '../utils/referencePresentation';
import {projectDefinitions} from '../utils/projectReferences';

export default function AuthoringValuePreview({project,value,field='',depth=0}:{project:VNProject;value:any;field?:string;depth?:number}){
 const {t}=useTranslation('ui'),[expanded,setExpanded]=useState(false);
 if(value===undefined)return <span>{t('clarity.preview.absent','Not present in this version')}</span>;
 if(value===null)return <span>{t('clarity.preview.none','None selected')}</span>;
 if(typeof value==='boolean')return <span>{value?t('clarity.preview.yes','Yes'):t('clarity.preview.no','No')}</span>;
 if(typeof value!=='object'){
  let text=String(value);
  if(/^(data:|blob:|flourish-asset:)/.test(text)||/Url$/i.test(field))text=t('clarity.preview.media','Media file');
  else if(/Id$/.test(field)){const matches=projectDefinitions(project).filter(d=>d.id===text);text=matches.length===1?definitionLabel(project,matches[0],t):t('clarity.preview.item','Selected item is unavailable or needs review');}
  return <span className="whitespace-pre-wrap break-words">{text||t('clarity.preview.empty','Empty text')}</span>;
 }
 if(depth>5)return <span>{t('clarity.preview.deep','Additional nested settings; review this item in its editor for full detail.')}</span>;
 if(Array.isArray(value)){
  if(!value.length)return <span>{t('clarity.preview.noEntries','No entries')}</span>;
  return <><ol className="list-decimal pl-5 space-y-2">{(expanded?value:value.slice(0,8)).map((entry,index)=><li key={index}><AuthoringValuePreview project={project} value={entry} depth={depth+1}/></li>)}</ol>{value.length>8&&<button className="underline mt-2" onClick={()=>setExpanded(!expanded)}>{expanded?t('clarity.preview.less','Show fewer entries'):t('clarity.preview.all','Show all entries')} ({value.length})</button>}</>;
 }
 const entries=Object.entries(value).filter(([key])=>!['id','type','metadata','extensions','extension','plugins'].includes(key));
 return <div>{value.type&&<p className="font-medium mb-1">{commandDescription(project,value,t)}</p>}{value.type&&<button className="underline text-sm" onClick={()=>setExpanded(!expanded)}>{expanded?t('clarity.preview.hideSettings','Hide settings'):t('clarity.preview.settings','Compare this command’s settings')}</button>}{(!value.type||expanded)&&<dl className="space-y-1">{entries.map(([key,item])=><div key={key} className="border-l pl-2"><dt className="text-[var(--text-secondary)]">{t('clarity.field.'+key,key.replace(/Ids?$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,s=>s.toUpperCase()))}</dt><dd><AuthoringValuePreview project={project} value={item} field={key} depth={depth+1}/></dd></div>)}</dl>}</div>;
}
