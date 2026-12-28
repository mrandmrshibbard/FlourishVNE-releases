import React, { useContext, useLayoutEffect, useRef } from 'react';
import { MovementContext } from './MovementTarget';
import type { ArrivalAdapter } from './arrivalRuntime';

export function ArrivalHotspot({children,...adapter}:ArrivalAdapter&{children:React.ReactNode;key?:string}){
    const runtime=useContext(MovementContext),marker=useRef<HTMLSpanElement>(null),latest=useRef(adapter);latest.current=adapter;
    useLayoutEffect(()=>{const element=marker.current?.firstElementChild as HTMLElement|undefined;return element&&runtime?runtime.arrivals.attach(element,()=>latest.current):undefined;},[runtime,!!adapter.trigger]);
    if(!adapter.trigger)return <>{children}</>;
    return <span ref={marker} data-vn-arrival={adapter.id} style={{display:'contents'}}>{children}</span>;
}
