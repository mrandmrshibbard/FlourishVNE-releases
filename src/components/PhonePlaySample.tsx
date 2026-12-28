import React,{useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import type {VNProject} from '../types/project';
import {ProjectProvider} from '../contexts/ProjectContext';
import {makeUIPlaySample} from '../utils/uiPlaySample';
import LivePreview from './LivePreview';

export default function PhonePlaySample({project}:{project:VNProject}){
 const {t}=useTranslation('ui'),[sample,setSample]=useState<VNProject|null>(null);
 const open=()=>{
  const p=makeUIPlaySample(project,'dialogue',t('f07.phone.sampleText','Phone test: use the sample app buttons to explore your phone.'),null,crypto.randomUUID());
  const screenId='phone-sample-controls';
  const choices=[['home',t('f07.phone.home','Home')],['chat',t('f07.phone.chat','Messages')],['contacts',t('f07.phone.contacts','Contacts')],['history',t('f07.phone.history','Recent activity')],['gallery',t('f07.phone.gallery','Gallery')],['map',t('f07.phone.map','Map')],['settings',t('f07.phone.settings','Wallpapers')]];
  p.uiScreens[screenId]={id:screenId,name:'Phone sample controls',hudNonBlocking:true,showDialogue:false,passThrough:true,transitionIn:'none',transitionOut:'none',elements:Object.fromEntries(choices.map(([appId,text],i)=>[appId,{id:appId,name:text,type:'Button',text,x:2,y:2+i*8,width:18,height:7,anchorX:0,anchorY:0,font:p.ui.choiceTextFont,actions:[{type:'OpenPhoneApp',appId}]}]))} as any;
  p.ui.gameHudScreenId=screenId;
  (p.scenes['ui-sample'].commands as any[]).unshift({id:'phone-open',type:'ShowPhone'});
  setSample(p);
 };
 return <><button data-editor-canvas-button disabled={project.ui.phoneDisabled} className="rounded border px-3 py-2 text-sm disabled:opacity-50" onClick={open}>{t('f07.phone.try','Try all phone apps in play')}</button>{sample&&createPortal(<div className="fixed inset-0 z-[10004] bg-slate-950 text-white flex flex-col" role="dialog" aria-modal="true"><div className="p-3 flex gap-3 justify-between"><p>{t('f07.phone.testHelp','A separate test with fresh player values; the sample controls aren’t part of your game. Map needs a map chosen, and Wallpapers needs at least one wallpaper. Your normal test saves aren’t affected.')}</p><button className="shrink-0 border rounded p-2" onClick={()=>setSample(null)}>{t('f07.phone.close','Close phone test')}</button></div><div className="relative min-h-0 flex-1" style={{contain:'layout paint'}}><ProjectProvider key={sample.id} initialProject={sample} authoring={false}><LivePreview hideCloseButton startAt={{sceneId:'ui-sample',index:0}} onClose={()=>setSample(null)}/></ProjectProvider></div></div>,document.body)}</>;
}
