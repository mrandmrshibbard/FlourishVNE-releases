import React,{useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {orderedCatalog,moveCatalogEntry} from '../utils/settingsRules';
export default function SettingsCatalogOrder({project,kind,onUpdate}:{project:VNProject;kind:'cgGallery'|'musicGallery'|'chapters';onUpdate:(patch:Partial<VNProject>)=>void}){
    const {t}=useTranslation('settings'),[search,setSearch]=useState('');
    const config=project[kind],entries:any= config?.entries??{},ordered=orderedCatalog<any>(entries,kind!=='cgGallery');
    return <details className="rounded border border-slate-600 p-3 my-3 text-sm"><summary>{t('f08.order.title','Review player order')}</summary><p>{t('f08.order.help','This is the order players see. Moving an entry also changes which item uses each free-placed gallery box. Existing ties stay unchanged until you move an entry.')}</p><input aria-label={t('f08.order.find','Find an entry')} placeholder={t('f08.order.find','Find an entry')} className="bg-slate-800 p-2" value={search} onChange={e=>setSearch(e.target.value)}/><ol className="max-h-60 overflow-auto">{ordered.map((entry,index)=>entry.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())&&<li key={entry.id} className="py-2 flex gap-3"><span className="flex-1">{index+1}. {entry.name}</span>{[-1,1].map(direction=><button key={direction} disabled={index+direction<0||index+direction>=ordered.length} className="underline disabled:opacity-40" onClick={()=>onUpdate({[kind]:{...config,entries:moveCatalogEntry(entries,entry.id,direction,kind!=='cgGallery')}})}>{direction<0?t('f08.order.up','Move up'):t('f08.order.down','Move down')}</button>)}</li>)}</ol></details>;
}
