import React, {useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useProject} from '../../contexts/ProjectContext';
import {referencesTo} from '../../utils/projectReferences';
import {referenceLocation,openReferenceLocation} from '../../utils/referencePresentation';
import {createCommand} from '../../utils/commandFactory';
import {CommandType, type VNScene} from '../../features/scene/types';

const RelatedUses:React.FC<{category:'commonEvents'|'uiScreens';id:string}>=({category,id})=>{
    const {project,dispatch}=useProject(),{t}=useTranslation('ui');
    const uses=useMemo(()=>referencesTo(project,{category,id}),[project,category,id]);
    const [sceneId,setSceneId]=useState('');
    const addCall=()=>{
        const scene=project.scenes[sceneId];if(!scene)return;
        const command={...createCommand(CommandType.CallCommonEvent,project),id:crypto.randomUUID(),commonEventId:id};
        const result=dispatch({type:'ADD_COMMAND',payload:{sceneId,command}});
        if((result as unknown)!==false)openReferenceLocation(['scenes',sceneId,'commands',scene.commands.length],()=>{});
    };
    return <details className="p-3 text-sm border-b border-[var(--border-subtle)]"><summary>{t('f10.connectedUses','Where this is connected ({{count}})',{count:uses.length})}</summary>
        <p className="my-2">{t('f10.usesScope','These are the links you’ve made, not proof that players reach them. Links made by scripts may be missing. Back returns you to this editor.')}</p>
        <div className="max-h-48 overflow-auto space-y-2">{uses.map((use,index)=><button key={index} className="block w-full text-left underline break-words" onClick={()=>openReferenceLocation(use.path,()=>{})}>{referenceLocation(project,use.path,t)}</button>)}</div>
        {!uses.length&&<p>{t('f10.noUses','No connections found in the checked fields.')}</p>}
        {category==='commonEvents'&&<div className="mt-3 space-y-2"><label className="block">{t('f10.callScene','Add a call at the end of a scene')}<select className="block w-full bg-[var(--bg-primary)] p-2" value={sceneId} onChange={e=>setSceneId(e.target.value)}><option value="">{t('f10.chooseScene','Choose a scene')}</option>{(Object.values(project.scenes) as VNScene[]).map(scene=><option key={scene.id} value={scene.id}>{scene.name}</option>)}</select></label><button disabled={!project.scenes[sceneId]} className="underline disabled:opacity-40" onClick={addCall}>{t('f10.addCall','Add call and edit its inputs')}</button></div>}
    </details>;
}
export default RelatedUses;
