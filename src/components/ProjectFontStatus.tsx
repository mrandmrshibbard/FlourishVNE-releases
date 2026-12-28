import React,{useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProjectFont} from '../types/project';
import {loadFontOnce} from '../utils/styleUtils';
import {resolveFieldUrl} from '../utils/assetStore';
export default function ProjectFontStatus({font,projectId}:{font:VNProjectFont;projectId:string}){
    const {t}=useTranslation('settings'),[status,setStatus]=useState<'loading'|'loaded'|'failed'>('loading'),[retry,setRetry]=useState(0);
    useEffect(()=>{let active=true;setStatus('loading');void loadFontOnce(font.fontFamily,resolveFieldUrl(projectId,font.fontUrl)).then(ok=>{if(active)setStatus(ok?'loaded':'failed');}).catch(()=>{if(active)setStatus('failed');});return()=>{active=false;};},[font.fontFamily,font.fontUrl,projectId,retry]);
    return <p role="status" className="text-sm">{status==='loading'?t('f08.font.loading','Checking font…'):status==='loaded'?t('f08.font.loaded','Project font loaded — included in offline builds'):t('f08.font.failed','This font did not load. Replace its file or retry; text may use a fallback.')} {status==='failed'&&<button className="underline" onClick={()=>setRetry(n=>n+1)}>{t('f08.font.retry','Retry')}</button>}</p>;
}
