import React, {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';

const MoviePlaybackFrame: React.FC<{
    src?:string|null; continueOnFailure?:boolean; onContinue:()=>void; onExit:()=>void;
    children:(onError:()=>void,retry:number)=>React.ReactNode;
}> = ({src,continueOnFailure,onContinue,onExit,children}) => {
    const {t}=useTranslation('ui');
    const [failed,setFailed]=useState(!src),[retry,setRetry]=useState(0),handled=useRef(false);
    useEffect(()=>{setFailed(!src);handled.current=false;},[src]);
    useEffect(()=>{if(failed && continueOnFailure && !handled.current){handled.current=true;onContinue();}},[failed,continueOnFailure,onContinue]);
    if(failed)return <div className="relative z-10 rounded bg-black/90 p-6 text-center text-white" role="alert" onClick={e=>e.stopPropagation()}>
        <p>{t('f06.movie.failed','This video could not be played.')}</p>
        <p className="mt-2 text-sm">{src ? t('f06.movie.retryHelp','Try playing it again, or return to the title screen.') : t('f06.movie.missingHelp','The video is missing from this game. You can return to the title screen.')}</p>
        {src && <button className="mt-4 rounded border px-4 py-2" onClick={()=>{handled.current=false;setFailed(false);setRetry(n=>n+1);}}>{t('f06.movie.retry','Try again')}</button>}
        <button className="mt-4 ml-3 rounded border px-4 py-2" onClick={onExit}>{t('f06.movie.title','Return to title')}</button>
    </div>;
    return <>{children(()=>setFailed(true),retry)}</>;
}

export default MoviePlaybackFrame;
