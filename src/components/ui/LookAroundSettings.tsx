import React, {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {VNLookAroundSettings} from '../../types/shared';
import {roomSettings} from '../../utils/lookAround';
import {getRoomPreviewStatus,requestRoomPreview,subscribeRoomPreview} from '../../utils/lookAroundEditor';
import {NumberField} from './NumberField';

export default function LookAroundSettings({value,onChange,roomId}:{value?:VNLookAroundSettings;onChange:(value:VNLookAroundSettings)=>void;roomId?:string}) {
    const {t}=useTranslation('ui'), s=roomSettings(value);
    const [status,setStatus]=useState(()=>getRoomPreviewStatus(roomId));
    useEffect(()=>{const update=()=>setStatus(getRoomPreviewStatus(roomId));update();return subscribeRoomPreview(update);},[roomId]);
    const patch=(p:Partial<VNLookAroundSettings>)=>onChange({...value,...p});
    const noSpace=!!status&&!status.loading&&!status.canMoveX&&!status.canMoveY;
    const selectClass='block w-full rounded border border-[var(--border-default)] bg-[var(--bg-secondary)] p-1';
    return <section className="my-4 space-y-3 text-sm" data-look-around-settings>
        <h3 className="font-bold text-[var(--accent-cyan)]">{t('lookAround.title','Look Around')}</h3>
        <label className="flex items-center gap-2"><input type="checkbox" checked={s.enabled} onChange={e=>patch({enabled:e.target.checked})}/>{t('lookAround.enableSimple','Enable Look Around')}</label>
        {s.enabled&&<>
            <p>{t('lookAround.simpleHelp','Pan across a single background. Try it below, then move your mouse inside the picture.')}</p>
            <label className="block">{t('lookAround.axis','Movement')}<select className={selectClass} value={s.axis} onChange={e=>patch({axis:e.target.value as VNLookAroundSettings['axis']})}>
                <option value="horizontal">{t('lookAround.horizontal','Left and right')}</option><option value="vertical">{t('lookAround.vertical','Up and down')}</option><option value="both">{t('lookAround.both','Both directions')}</option>
            </select></label>
            <label className="block">{t('lookAround.backgroundSize','Background size')} <output>{Number((s.zoom*100).toFixed(3))}%</output>
                <input aria-label={t('lookAround.backgroundSize','Background size')} className="w-full" type="range" min={100} max={400} step={1} value={s.zoom*100} onChange={e=>patch({zoom:Number(e.target.value)/100})}/>
            </label>
            <div className="rounded border border-[var(--border-default)] bg-[var(--bg-secondary)] p-2 space-y-2">
                <p role="status">{!status?t('lookAround.openCanvas','Open this room on the canvas to preview it. You can also use Test Play.')
                    :status.loading?t('lookAround.loading','Checking the background…')
                    :!status.hasBackground?t('lookAround.noBackground','No background is visible here yet. Choose a background, or select a later scene command.')
                    :noSpace?t('lookAround.noSpace','This background fills the view. Make it larger to give the camera room to move.')
                    :status.preview?t(s.input==='drag'?'lookAround.hintDrag':s.input==='pointer'?'lookAround.hintPointer':'lookAround.hintEdge',s.input==='drag'?'Drag an empty part of the picture.':s.input==='pointer'?'Move your mouse across the picture.':'Move your mouse near an edge of the picture.')
                    :t('lookAround.ready','Ready. Try it on the canvas or use Test Play.')}</p>
                {noSpace&&status?.hasBackground&&<button type="button" className="w-full rounded px-3 py-2 bg-[var(--accent-cyan)] text-[var(--bg-primary)] font-semibold" onClick={()=>{patch({zoom:Math.max(1.25,s.zoom)});if(roomId)requestRoomPreview(roomId,true);}}>{t('lookAround.addSpace','Add panning space')}</button>}
                <button type="button" aria-pressed={!!status?.preview} disabled={!status||status.loading||noSpace} className="w-full rounded border border-[var(--border-default)] px-3 py-2 disabled:opacity-50" onClick={()=>roomId&&requestRoomPreview(roomId,!status?.preview)}>{status?.preview?t('lookAround.stopPreview','Stop preview'):t('lookAround.tryMovement','Try movement')}</button>
            </div>
            <details>
                <summary className="cursor-pointer font-semibold">{t('lookAround.advanced','Advanced settings')}</summary>
                <div className="mt-2 space-y-3">
                    <label className="block">{t('lookAround.input','Mouse control')}<select className={selectClass} value={s.input} onChange={e=>patch({input:e.target.value as VNLookAroundSettings['input']})}>
                        <option value="edge">{t('lookAround.edge','Move toward the edges')}</option><option value="pointer">{t('lookAround.pointer','Follow the pointer')}</option><option value="drag">{t('lookAround.drag','Click and drag the background')}</option>
                    </select></label>
                    {s.input==='edge'&&<label className="block">{t('lookAround.speed','Edge speed (view widths/heights per second)')}<NumberField mode="optional" value={value?.speed} default={.6} min={.05} max={3} step={.05} onChange={speed=>patch({speed})}/></label>}
                    <label className="block">{t('lookAround.smoothing','Smoothing (seconds; 0 = immediate)')}<NumberField mode="optional" value={value?.smoothing} default={.15} min={0} max={1} step={.05} onChange={smoothing=>patch({smoothing})}/></label>
                    {s.axis!=='vertical'&&<label className="block">{t('lookAround.startX','Starting view: left 0% → right 100%')}<NumberField mode="optional" value={value?.startX===undefined?undefined:value.startX*100} default={50} min={0} max={100} step={1} onChange={n=>patch({startX:n===undefined?undefined:n/100})}/></label>}
                    {s.axis!=='horizontal'&&<label className="block">{t('lookAround.startY','Starting view: top 0% → bottom 100%')}<NumberField mode="optional" value={value?.startY===undefined?undefined:value.startY*100} default={50} min={0} max={100} step={1} onChange={n=>patch({startY:n===undefined?undefined:n/100})}/></label>}
                    <label className="block">{t('lookAround.zoom','Room zoom (×)')}<NumberField mode="optional" value={value?.zoom} default={1} min={1} max={4} step={.1} onChange={zoom=>patch({zoom})}/></label>
                    <p>{t('lookAround.touch','On touchscreens, drag an empty part of the background. Dragging an object still uses that object.')}</p>
                    <p>{t('lookAround.help','Use one wide or tall background. Pictures and hot spots move with the room; dialogue and menus stay still. Positions are percentages of the whole room. Turn this off to restore the normal view.')}</p>
                    <p>{t('lookAround.priority','Look Around replaces parallax and Pan/Zoom in this room. Their settings are kept for when you turn it off. A still image sizes the room automatically.')}</p>
                </div>
            </details>
        </>}
    </section>;
}
