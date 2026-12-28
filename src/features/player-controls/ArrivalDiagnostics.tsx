import React,{useContext,useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {useTranslation} from 'react-i18next';
import {MovementContext} from './MovementTarget';
import {elementMatrix} from './movementGeometry';
import {shapePolygon} from './arrivalGeometry';
import {transformPoint} from './movementModel';
import {ownerKey,targetKey} from './model';

export function ArrivalDiagnostics(){
    const runtime=useContext(MovementContext),{t}=useTranslation('ui'),[rows,setRows]=useState<any[]>([]);
    useEffect(()=>{const timer=setInterval(()=>setRows(runtime?.arrivals.outlines()??[]),80);return()=>clearInterval(timer);},[runtime]);
    const overlap=rows.filter(r=>r.inside).filter((r,_,all)=>all.some(other=>other.id!==r.id&&ownerKey(other.owner)===ownerKey(r.owner)&&targetKey(other.trigger.target)===targetKey(r.trigger.target)));
    const points=(ps:{x:number;y:number}[])=>ps.map(p=>p.x+','+p.y).join(' ');
    return createPortal(<div data-arrival-diagnostics style={{position:'fixed',inset:0,pointerEvents:'none',zIndex:2147483644}}>
        <svg width="100%" height="100%">{rows.map(row=>{const s=getComputedStyle(row.element),width=parseFloat(s.width),height=parseFloat(s.height),matrix=elementMatrix(row.element);
            const shape=row.shape==='circle'?Array.from({length:64},(_,i)=>({x:width/2+width/2*Math.cos(i*Math.PI/32),y:height/2+height/2*Math.sin(i*Math.PI/32)})):shapePolygon({...row,width,height});
            return <g key={ownerKey(row.owner)+row.id}><polygon points={points(shape.map(p=>transformPoint(matrix,p)))} fill="none" stroke={row.inside?'#4ade80':'#fbbf24'} strokeWidth="3"/><polygon points={points(row.footprint)} fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 4"/>{row.trigger.detection==='center'&&<circle cx={row.footprint.reduce((n,p)=>n+p.x,0)/row.footprint.length} cy={row.footprint.reduce((n,p)=>n+p.y,0)/row.footprint.length} r="4" fill="#22d3ee"/>}</g>;
        })}</svg>
        {overlap.length>1&&<p role="status" style={{position:'absolute',left:12,bottom:12,background:'#172033',color:'#fff',padding:10,border:'2px solid #fbbf24'}}>{t('arrival.overlap',{names:overlap.map(r=>r.name).join(', ')})}</p>}
    </div>,document.fullscreenElement??document.body);
}
