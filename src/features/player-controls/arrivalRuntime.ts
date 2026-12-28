import type { VNCondition, VNUIAction } from '../../types/shared';
import type { ArrivalTrigger, RuntimeOwner, VisualTarget } from './types';
import type { InteractionStore } from './runtimeStore';
import type { PlayerInputDispatcher } from './inputDispatcher';
import { ownerKey } from './model';
import { elementMatrix } from './movementGeometry';
import { inverse, transformPoint, type Point } from './movementModel';
import { detectionPoints, intersectsShape, sweptEntry, type ArrivalShape } from './arrivalGeometry';
import {validVisualTarget} from './movementTargets';
import type {VNProject} from '../../types/project';

export interface ArrivalAdapter {
    id:string; name:string; owner:RuntimeOwner; trigger?:ArrivalTrigger; active?:boolean;
    shape:'rect'|'circle'|'poly'; points?:number[]; conditions?:VNCondition[]; actions:VNUIAction[]; order:number;
    follows?:boolean;
}
export interface ArrivalTargetSample { identity:string; points:Point[]; before?:Point[]; dragging?:boolean; waiting?:boolean;
    continuous?:boolean }
interface Entry { element:HTMLElement; read:()=>ArrivalAdapter; epoch:number }
interface Previous { identity:string; points:Point[]; active:boolean }
export const arrivalKey=(owner:RuntimeOwner,id:string)=>ownerKey(owner)+':arrival:'+id;
export const arrivalListId=(id:string)=>'player-arrival:'+id;
export function arrivalStack(element:HTMLElement){
    const stack:{element:HTMLElement;z:number}[]=[];
    for(let el:HTMLElement|null=element;el;el=el.parentElement){
        const s=getComputedStyle(el);
        const positioned=s.position&&s.position!=='static',flexItem=el.parentElement&&/flex|grid/.test(getComputedStyle(el.parentElement).display);
        if(el===element||(positioned||flexItem)&&s.zIndex&&s.zIndex!=='auto'
            ||[s.transform,s.translate,s.rotate,s.scale,s.filter,s.perspective].some(v=>v&&v!=='none')
            ||s.opacity&&Number(s.opacity)<1||s.isolation==='isolate'||/paint|layout/.test(s.contain))stack.unshift({element:el,z:parseFloat(s.zIndex)||0});
    }
    return stack;
}
export function compareArrivalStacks(a:ReturnType<typeof arrivalStack>,b:ReturnType<typeof arrivalStack>){
    let i=0;while(i<a.length&&i<b.length&&a[i].element===b[i].element)i++;
    return (b[i]?.z??0)-(a[i]?.z??0);
}
export function authoredArrivalOrder(project:VNProject,owner:RuntimeOwner,id:string,fallback:number){
    const ids=owner.kind==='scene'?(project.scenes[owner.id]?.commands??[]).map(c=>c.id):Object.keys(project.uiScreens[owner.id]?.elements??{});
    const index=ids.indexOf(id);if(index>=0)return index;
    let offset=ids.length;
    for(const event of Object.values(project.commonEvents??{})){const index=event.commands.findIndex(c=>c.id===id);if(index>=0)return offset+index;offset+=event.commands.length;}
    return offset+fallback;
}

export class ArrivalRuntime {
    private entries=new Set<Entry>();
    private previous=new Map<string,Previous>();
    private suppressed=new Map<string,RuntimeOwner>();
    private epoch=-1;
    host:{run:(spot:ArrivalAdapter)=>void; running:(spot:ArrivalAdapter)=>boolean} | undefined;
    constructor(readonly store:InteractionStore,private input:PlayerInputDispatcher,
        private sample:(owner:RuntimeOwner,target:VisualTarget,trigger?:ArrivalTrigger)=>ArrivalTargetSample|undefined) {}
    attach(element:HTMLElement,read:()=>ArrivalAdapter){const entry={element,read,epoch:this.store.epoch};this.entries.add(entry);return()=>{
        this.entries.delete(entry);
        const spot=read(),state=this.input.currentState();
        if(entry.epoch===this.store.epoch&&!state.suspended&&this.store.isCurrent(spot.owner)&&state.owners.some(o=>o.runtimeOwner&&ownerKey(o.runtimeOwner)===ownerKey(spot.owner))){
            const key=arrivalKey(spot.owner,spot.id),previous=this.previous.get(key);if(previous)previous.active=false;
            const record=this.store.arrivals[key];if(record)delete record.pending;
        }
    };}
    suppressAppear(owner:RuntimeOwner,ids:string[]){for(const id of ids)this.suppressed.set(arrivalKey(owner,id),owner);}
    private eligible(entry:Entry) {
        const spot=entry.read(),state=this.input.currentState(),style=getComputedStyle(entry.element);
        return !!spot.trigger&&validVisualTarget(spot.trigger.target)&&['entry','visit'].includes(spot.trigger.repeat)&&['center','footprint'].includes(spot.trigger.detection)&&spot.active!==false&&this.store.isCurrent(spot.owner)&&!spot.owner.phase&&entry.element.isConnected
            &&style.display!=='none'&&style.visibility!=='hidden'&&state.conditions(spot)
            &&state.owners.some(o=>o.runtimeOwner&&ownerKey(o.runtimeOwner)===ownerKey(spot.owner));
    }
    private geometry(entry:Entry){
        const style=getComputedStyle(entry.element),inv=inverse(elementMatrix(entry.element));if(!inv)return;
        const shape:ArrivalShape={shape:entry.read().shape,points:entry.read().points,width:parseFloat(style.width)||entry.element.clientWidth,height:parseFloat(style.height)||entry.element.clientHeight};
        if(!shape.width||!shape.height)return;
        return {shape,local:(p:Point)=>transformPoint(inv,p),tolerance:.75*Math.max(Math.hypot(inv.a,inv.b),Math.hypot(inv.c,inv.d))};
    }
    tick(){
        if(this.epoch!==this.store.epoch){this.previous.clear();this.epoch=this.store.epoch;}
        for(const key of this.previous.keys())if(!this.store.arrivals[key])this.previous.delete(key);
        for(const [key,owner] of this.suppressed)if(!this.store.isCurrent(owner))this.suppressed.delete(key);
        const state=this.input.currentState();if(state.suspended||state.blocking||document.hidden)return;
        const stacks=new Map([...this.entries].map(e=>[e,arrivalStack(e.element)]));
        const entries=[...this.entries].sort((a,b)=>compareArrivalStacks(stacks.get(a)!,stacks.get(b)!)||a.read().order-b.read().order);
        for(const entry of entries){
            entry.epoch=this.store.epoch;
            const spot=entry.read(),trigger=spot.trigger;if(!trigger)continue;
            const key=arrivalKey(spot.owner,spot.id),previous=this.previous.get(key),saved=this.store.arrivals[key];
            if(!state.owners.some(o=>o.runtimeOwner&&ownerKey(o.runtimeOwner)===ownerKey(spot.owner)))continue;
            const sample=this.eligible(entry)?this.sample(spot.owner,trigger.target,trigger):undefined,g=this.geometry(entry);
            if(!sample||!g||sample.waiting){
                if(previous)previous.active=false;
                if(!sample){
                    if(saved)delete saved.pending;
                    this.suppressed.delete(key);
                    this.previous.set(key,{identity:'',points:[],active:false});
                }
                continue;
            }
            const points=detectionPoints(sample.points,trigger.detection).map(g.local);
            const initial=!!previous&&previous.active&&previous.identity===sample.identity;
            const from=sample.before??(previous?.active&&(sample.dragging||sample.continuous&&previous.identity===sample.identity)?previous.points:undefined);
            const before=from&&detectionPoints(from,trigger.detection).map(g.local);
            const restored=!previous&&(!!saved||this.suppressed.has(key));this.suppressed.delete(key);
            const record=saved??(this.store.arrivals[key]={owner:{...spot.owner},hotspotId:spot.id,target:structuredClone(trigger.target),inside:false,fired:false});
            const priorInside=before?intersectsShape(before,g.shape,initial&&record.inside?g.tolerance:0):initial?record.inside:intersectsShape(points,g.shape);
            const inside=intersectsShape(points,g.shape,priorInside?g.tolerance:0);
            const entryByMovement=!!before&&!priorInside&&sweptEntry(before,points,g.shape);
            const changedPosition=previous&&previous.active&&previous.identity!==sample.identity;
            const appeared=!initial||changedPosition;
            const entryByOccupancy=(!!trigger.anyMovement||!!spot.follows)&&initial&&!record.inside&&inside;
            const fire=!restored&&(entryByMovement||entryByOccupancy||appeared&&!!trigger.onAppear&&inside);
            record.inside=inside;
            if(fire&&!(trigger.repeat==='visit'&&record.fired)&&!record.pending&&!this.host?.running(spot))record.pending=true;
            this.previous.set(key,{identity:sample.identity,points:sample.points,active:true});
        }
        const waitingOwners=new Set(entries.filter(e=>this.host?.running(e.read())).map(e=>ownerKey(e.read().owner)));
        for(const entry of entries){
            const spot=entry.read(),record=this.store.arrivals[arrivalKey(spot.owner,spot.id)];
            if(!record?.pending||waitingOwners.has(ownerKey(spot.owner)))continue;
            const latest=this.input.currentState();if(latest.suspended||latest.blocking)break;
            if(!this.eligible(entry)){delete record.pending;continue;}
            const sample=spot.trigger&&this.sample(spot.owner,spot.trigger.target,spot.trigger);
            if(!sample){delete record.pending;continue;}
            if(sample.waiting)continue;
            delete record.pending;record.fired=true;this.host?.run(spot);
            if(this.host?.running(spot))waitingOwners.add(ownerKey(spot.owner));
        }
    }
    outlines(){return [...this.entries].filter(e=>this.eligible(e)).flatMap(entry=>{const spot=entry.read(),sample=spot.trigger&&this.sample(spot.owner,spot.trigger.target,spot.trigger);return sample&&!sample.waiting?[{...spot,element:entry.element,footprint:sample.points,inside:this.store.arrivals[arrivalKey(spot.owner,spot.id)]?.inside??false}]:[];});}
}
