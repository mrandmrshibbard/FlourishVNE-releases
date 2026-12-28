export interface RecoveryOrigin {key:string;savedAt:number;label:string;}
const key=(id:string)=>'flourish:recovery-origin:'+id;
export function markRecoveryOrigin(projectId:string,origin:RecoveryOrigin){
    localStorage.setItem(key(projectId),JSON.stringify(origin));
}
export function getRecoveryOrigin(projectId:string):RecoveryOrigin|undefined{
    try{const value=localStorage.getItem(key(projectId));return value?JSON.parse(value):undefined;}
    catch{return {key:'unavailable',savedAt:Date.now(),label:'Project with unavailable recovery history'};}
}
export function clearRecoveryOrigin(projectId:string){try{localStorage.removeItem(key(projectId));}catch{}}
