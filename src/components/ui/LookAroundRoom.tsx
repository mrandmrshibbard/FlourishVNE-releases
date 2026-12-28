import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { VNLookAroundSettings } from '../../types/shared';
import { advanceRoom, clamp, LookAroundStore, normalizeView, roomExtent, roomSettings, type RoomView } from '../../utils/lookAround';
import {publishRoomPreview,registerRoomPreview} from '../../utils/lookAroundEditor';

const identity = (p: RoomView) => p;
export const RoomCoordinates = createContext({ toViewport: identity, fromViewport: identity, rotationAspect: () => 1 });
export const LookAroundStoreContext = createContext<LookAroundStore | null>(null);

export default function LookAroundRoom({ settings, imageUrl, roomId, active = true, editor = false, worldRef, onSize, onSettingsChange, children }: {
    key?: string; settings?: VNLookAroundSettings; imageUrl?: string | null; roomId: string; active?: boolean; editor?: boolean;
    worldRef?: React.RefObject<HTMLDivElement>; onSize?: (size: {width:number;height:number}) => void;
    onSettingsChange?: (settings: VNLookAroundSettings) => void; children: React.ReactNode;
}) {
    const store = useContext(LookAroundStoreContext);
    const outer = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const storeEpoch = store?.epoch;
    const s = roomSettings(settings), [aspect, setAspect] = useState(0), [viewport, setViewport] = useState({width:1,height:1});
    const [preview, setPreview] = useState(false), [editorView,setEditorView] = useState<RoomView | null>(null);
    const [imageState,setImageState] = useState<'idle'|'loading'|'ready'|'error'>('idle');
    const position = useRef(normalizeView(store?.get(roomId),settings));
    const onSizeRef = useRef(onSize); onSizeRef.current = onSize;
    const extent = roomExtent(viewport.width,viewport.height,aspect,settings);
    const coordinates = React.useMemo(() => {
        const convert = (p:RoomView,inverse:boolean) => {
            const w=world.current?.getBoundingClientRect(), v=(outer.current?.closest('[data-vn-play-root]') ?? outer.current)?.getBoundingClientRect();
            if(!w?.width||!w.height||!v?.width||!v.height)return p;
            return inverse ? {x:(v.left+p.x*v.width/100-w.left)/w.width*100,y:(v.top+p.y*v.height/100-w.top)/w.height*100}
                :{x:(w.left+p.x*w.width/100-v.left)/v.width*100,y:(w.top+p.y*w.height/100-v.top)/v.height*100};
        };
        return {
            toViewport:(p:RoomView)=>convert(p,false), fromViewport:(p:RoomView)=>convert(p,true),
            rotationAspect:()=>{const rect=world.current?.getBoundingClientRect();return rect?.height ? rect.width/rect.height : 1;},
        };
    },[]);
    useEffect(()=>{
        setAspect(0);setImageState('idle');if(!s.enabled||!imageUrl)return;
        let live=true;const img=new Image();setImageState('loading');
        img.onload=()=>{if(live){setAspect(img.naturalWidth/img.naturalHeight);setImageState('ready');}};
        img.onerror=()=>{if(live)setImageState('error');};img.src=imageUrl;return()=>{live=false;};
    },[s.enabled,imageUrl]);
    const canMoveX=extent.width-viewport.width>.5, canMoveY=extent.height-viewport.height>.5;
    const loading=imageState==='loading', hasBackground=!!imageUrl&&imageState!=='error';
    useEffect(()=>{
        if(!editor||!s.enabled)return;
        return registerRoomPreview(roomId,setPreview);
    },[editor,s.enabled,roomId]);
    useEffect(()=>{
        if(editor&&s.enabled)publishRoomPreview(roomId,{loading,hasBackground,canMoveX,canMoveY,preview});
    },[editor,s.enabled,roomId,loading,hasBackground,canMoveX,canMoveY,preview]);
    useLayoutEffect(()=>{
        if(!s.enabled||!outer.current)return;
        const el=outer.current, measure=()=>{
            const style=getComputedStyle(el);
            setViewport({width:parseFloat(style.width)||1,height:parseFloat(style.height)||1});
        };
        const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect();
    },[s.enabled]);
    useLayoutEffect(()=>{if(s.enabled)onSizeRef.current?.(extent);},[s.enabled,extent.width,extent.height]);
    useLayoutEffect(()=>{
        position.current=normalizeView(editor ? editorView : store?.get(roomId),settings);
    },[roomId,store,storeEpoch,editor,s.startX,s.startY,editorView]);
    useLayoutEffect(()=>{
        if(!s.enabled||!outer.current||!world.current)return;
        const el=outer.current, node=world.current;
        let frame=0,last=performance.now(),target={...position.current},pointer:RoomView|null=null;
        let drag:{id:number;x:number;y:number;view:RoomView;distance:number}|null=null,suppress=false;
        const hold=(id:number)=>{try{if(!el.hasPointerCapture(id))el.setPointerCapture(id);}catch{}};
        const running=()=>active&&(!editor||preview)&&!el.closest('[inert]')&&!document.hidden;
        const draw=()=>{node.style.transform=`translate(${-position.current.x*(extent.width-viewport.width)}px, ${-position.current.y*(extent.height-viewport.height)}px)`;};
        draw();
        const move=(e:PointerEvent)=>{
            if(!running())return;
            if(drag&&e.pointerId===drag.id){
                const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.distance=Math.max(drag.distance,Math.hypot(dx,dy));
                const r=el.getBoundingClientRect(),sx=r.width/viewport.width,sy=r.height/viewport.height;
                target={x:extent.width>viewport.width?clamp(drag.view.x-dx/sx/(extent.width-viewport.width)):drag.view.x,y:extent.height>viewport.height?clamp(drag.view.y-dy/sy/(extent.height-viewport.height)):drag.view.y};
                if(drag.distance>6){suppress=true;e.preventDefault();hold(e.pointerId);}return;
            }
            if((e.pointerType&&e.pointerType!=='mouse')||e.buttons||s.input==='drag'){pointer=null;return;}
            const r=el.getBoundingClientRect();pointer=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom?{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}:null;
            if(!(e.target instanceof Node)||!el.contains(e.target)||(e.target instanceof Element&&e.target.closest('[data-editor-room-controls]')))pointer=null;
        };
        const down=(e:PointerEvent)=>{
            pointer=null;target={...position.current};suppress=false;if(!running()||e.button!==0||!(e.target instanceof Element))return;
            if((!e.pointerType||e.pointerType==='mouse')&&s.input!=='drag')return;
            const control=e.target.closest('button,input,select,textarea,a,[role="button"],[data-vn-no-advance],[data-room-interactive],[data-vn-interactive]');
            const map=!!control?.hasAttribute('data-room-pan')&&!e.target.closest('[data-vn-map-area]');
            if(control&&control!==el&&!map)return;
            drag={id:e.pointerId,x:e.clientX,y:e.clientY,view:{...position.current},distance:0};
            e.preventDefault();
            if(!map)hold(e.pointerId);
        };
        const up=(e:PointerEvent)=>{if(drag?.id===e.pointerId){drag=null;if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);}};
        const click=(e:MouseEvent)=>{if(suppress){suppress=false;e.preventDefault();e.stopImmediatePropagation();}};
        const tick=(now:number)=>{
            const dt=Math.min((now-last)/1000,.05);last=now;
            if(running()){
                if(pointer&&!drag)target=advanceRoom(target,pointer,dt,extent,viewport,settings);
                const f=s.smoothing===0?1:1-Math.exp(-dt/s.smoothing);
                position.current={x:position.current.x+(target.x-position.current.x)*f,y:position.current.y+(target.y-position.current.y)*f};
                draw();if(!editor)store?.set(roomId,position.current,storeEpoch);
            }else{pointer=null;drag=null;target={...position.current};}
            frame=requestAnimationFrame(tick);
        };
        frame=requestAnimationFrame(tick);window.addEventListener('pointermove',move,{passive:false});el.addEventListener('pointerdown',down);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);el.addEventListener('click',click,true);
        return()=>{cancelAnimationFrame(frame);window.removeEventListener('pointermove',move);el.removeEventListener('pointerdown',down);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);el.removeEventListener('click',click,true);};
    },[s.enabled,s.input,s.speed,s.smoothing,s.startX,s.startY,extent.width,extent.height,viewport.width,viewport.height,roomId,active,editor,preview,editorView,store,storeEpoch]);
    if(!s.enabled)return <>{children}</>;
    return <div ref={outer} data-look-around-viewport data-vn-no-advance className="absolute inset-0 overflow-hidden" style={{touchAction:active&&(!editor||preview)?'none':undefined}}>
        <RoomCoordinates.Provider value={coordinates}><div ref={node=>{world.current=node;if(worldRef)(worldRef as React.MutableRefObject<HTMLDivElement|null>).current=node;if(node)node.toggleAttribute('inert',editor&&preview);}} data-look-around-world
            style={{position:'absolute',left:0,top:0,width:extent.width,height:extent.height,'--ppx':0,'--ppy':0} as React.CSSProperties}>{children}</div></RoomCoordinates.Provider>
        {editor&&<RoomPreviewControls preview={preview} toggle={()=>setPreview(v=>!v)} x={editorView?.x??s.startX} y={editorView?.y??s.startY} axis={s.axis} input={s.input} loading={loading} hasBackground={hasBackground} canMoveX={canMoveX} canMoveY={canMoveY}
            addSpace={onSettingsChange?()=>{onSettingsChange({...settings,zoom:Math.max(1.25,s.zoom)});setPreview(true);}:undefined}
            onChange={v=>{setPreview(false);setEditorView(v);}}/>}
    </div>;
}

import {useTranslation} from 'react-i18next';
function RoomPreviewControls({preview,toggle,x,y,axis,input,loading,hasBackground,canMoveX,canMoveY,addSpace,onChange}:{preview:boolean;toggle:()=>void;x:number;y:number;axis:string;input:string;loading:boolean;hasBackground:boolean;canMoveX:boolean;canMoveY:boolean;addSpace?:()=>void;onChange:(v:RoomView)=>void}){
    const {t}=useTranslation('ui');
    const canMove=canMoveX||canMoveY;
    return <div data-editor-room-controls className="absolute bottom-12 left-2 z-[8000] editor-canvas-panel rounded p-2 space-y-2 text-xs" style={{maxWidth:'calc(100% - 1rem)'}} onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
        <p role="status" style={{maxWidth:320}}>{loading?t('lookAround.loading','Checking the background…'):!hasBackground?t('lookAround.noBackground','No background is visible here yet. Choose a background, or select a later scene command.'):!canMove?t('lookAround.noSpace','This background fills the view. Make it larger to give the camera room to move.')
            :preview?t(input==='drag'?'lookAround.hintDrag':input==='pointer'?'lookAround.hintPointer':'lookAround.hintEdge',input==='drag'?'Drag an empty part of the picture.':input==='pointer'?'Move your mouse across the picture.':'Move your mouse near an edge of the picture.')
            :t('lookAround.canvasIdle','Canvas movement is off. Click Try movement.')}</p>
        <div className="flex flex-wrap items-center gap-2">
            {!loading&&!canMove&&hasBackground&&addSpace&&<button type="button" data-editor-canvas-button onClick={addSpace}>{t('lookAround.addSpace','Add panning space')}</button>}
            <button type="button" data-editor-canvas-button aria-pressed={preview} disabled={loading||!canMove} onClick={toggle}>{preview?t('lookAround.stopPreview','Stop preview'):t('lookAround.tryMovement','Try movement')}</button>
            {axis!=='vertical'&&<label className="flex items-center gap-1"><span aria-hidden="true">↔</span><input aria-label={t('lookAround.viewX','Look left / right')} disabled={!canMoveX||loading} type="range" min={0} max={100} value={x*100} onChange={e=>onChange({x:Number(e.target.value)/100,y})} style={{width:90}}/></label>}
            {axis!=='horizontal'&&<label className="flex items-center gap-1"><span aria-hidden="true">↕</span><input aria-label={t('lookAround.viewY','Look up / down')} disabled={!canMoveY||loading} type="range" min={0} max={100} value={y*100} onChange={e=>onChange({x,y:Number(e.target.value)/100})} style={{width:90}}/></label>}
        </div>
    </div>;
}
