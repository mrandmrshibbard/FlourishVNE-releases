import type {VNProject} from '../types/project';
import type {VNVariable} from '../features/variables/types';

export const usesCheckedSettings = (_project?: Pick<VNProject,'settingsRules'>) => true;

export function orderedCatalog<T extends {id:string;name:string;order?:number}>(entries:Record<string,T>|undefined,tieByName=true):T[]{
    return Object.values(entries??{}).sort((a,b)=>(a.order??0)-(b.order??0)||(tieByName?a.name.localeCompare(b.name):0));
}
export function nextCatalogOrder(entries:Record<string,{order?:number}>):number{
    return Math.max(-1,...Object.values(entries).map(e=>Number.isFinite(e.order)?e.order!:0))+1;
}
export function moveCatalogEntry<T extends {id:string;name:string;order?:number}>(entries:Record<string,T>,id:string,direction:number,tieByName=true):Record<string,T>{
    const list=orderedCatalog(entries,tieByName),index=list.findIndex(e=>e.id===id),next=index+direction;
    if(index<0||next<0||next>=list.length)return entries;
    [list[index],list[next]]=[list[next],list[index]];
    return Object.fromEntries(list.map((entry,order)=>[entry.id,{...entry,order}]));
}
export function checkedChapterValue(value:unknown,def:Partial<VNVariable>):string|number|boolean|undefined{
    if(typeof value!==def.type)return undefined;
    if(def.type==='number'){
        if(!Number.isFinite(value)||def.min!==undefined&&!Number.isFinite(def.min)||def.max!==undefined&&!Number.isFinite(def.max)||def.min!==undefined&&def.max!==undefined&&def.min>def.max)return undefined;
        return Math.min(def.max??Infinity,Math.max(def.min??-Infinity,value as number));
    }
    return value as string|boolean;
}
export function galleryUnlocked(entry:{unlockable?:boolean;unlockVariableId?:string|null},vars:Record<string,unknown>,checked=false):boolean{
    if(!entry.unlockable)return true;
    if(!entry.unlockVariableId)return !checked;
    const value=vars[entry.unlockVariableId];
    return checked?value===true:value===true||value==='true'||value===1;
}

export function mergeRememberedUnlocks(definitions:Record<string,VNVariable>,saved:Record<string,string|number|boolean>,remembered:Record<string,string|number|boolean>){
    const variables={...saved},persistent={...remembered};
    let changed=false;
    for(const v of Object.values(definitions)){
        if(v.type!=='boolean'||v.scope!=='persistent'||v.unlockMemory!=='remember-on-v1')continue;
        variables[v.id]=persistent[v.id]=remembered[v.id]===true||saved[v.id]===true;
        changed=true;
    }
    return {variables,persistent,changed};
}
