import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {XMarkIcon} from './icons';

export default function EditorPreviewExit({onClose,label,within}:{onClose:()=>void;label:string;within?:React.RefObject<HTMLElement>}) {
    const [target,setTarget]=useState<Element>(()=>document.fullscreenElement||document.body);
    const button=useRef<HTMLButtonElement>(null),restoreFocus=useRef(false);
    const update=useCallback(()=>{
        restoreFocus.current=document.activeElement===button.current;
        setTarget(document.fullscreenElement||within?.current||document.body);
    },[within]);
    useLayoutEffect(()=>{
        update();
        document.addEventListener('fullscreenchange',update);
        return ()=>document.removeEventListener('fullscreenchange',update);
    },[update]);
    useEffect(update,[update]);
    useLayoutEffect(()=>{if(restoreFocus.current){button.current?.focus();restoreFocus.current=false;}},[target]);
    return createPortal(<button ref={button} type="button" data-editor-preview-exit aria-label={label} title={label}
        onClick={event=>{event.stopPropagation();onClose();}}
        style={{position:'fixed',top:12,right:12,zIndex:2147483647,display:'flex',alignItems:'center',gap:8,padding:'8px 12px',border:'2px solid #fff',borderRadius:8,background:'#172033',color:'#fff',fontSize:14,fontWeight:600,cursor:'pointer',boxShadow:'0 2px 10px #0008'}}>
        <XMarkIcon className="w-6 h-6" aria-hidden="true"/>{label}
    </button>,target);
}
