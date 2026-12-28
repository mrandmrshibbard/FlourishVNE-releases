import type { ProjectDraftGuard, ProjectMutationAction } from '../state/actions';
import { encodeRecovery, decodeRecovery } from './recoveryCodec';
import type {VNProject} from '../types/project';
export interface StudioRecovery {
    projectId:string;projectTitle:string;label:string;kind:string;
    guard:ProjectDraftGuard;actions:ProjectMutationAction[];
    preview?:{text?:string;image?:string};
    editorState?:unknown;
    baseProject?:VNProject;
}
export interface RecoveryRecord {id:string;revision:number;data:string;savedAt?:number;discarded?:boolean;}
const db = () => new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('flourish-drafts',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
export async function writeDraftRecord(record:RecoveryRecord):Promise<RecoveryRecord> {
    const api=(window as any).electronAPI;
    if(api?.writeDraftRecovery) { const result=await api.writeDraftRecovery(record);if(result.error)throw Error(result.error);return result.record; }
    const database=await db();
    return new Promise((resolve,reject)=>{
        const tx=database.transaction('drafts','readwrite'),store=tx.objectStore('drafts');
        let value={...record,savedAt:Date.now()};
        const prior=store.get(record.id);
        prior.onsuccess=()=>{
            if(prior.result?.revision>=record.revision) {
                if(prior.result.revision===record.revision&&prior.result.data===record.data&&!!prior.result.discarded===!!record.discarded){value=prior.result;return;}
                tx.abort();return;
            }
            store.put(value);
        };
        tx.oncomplete=()=>{database.close();resolve(value);};
        tx.onerror=tx.onabort=()=>{database.close();reject(tx.error||Error('A newer draft copy already exists.'));};
    });
}
export async function readDraftRecords():Promise<{records:RecoveryRecord[];errors:Array<{file:string;message:string}>}> {
    const api=(window as any).electronAPI;
    if(api?.readDraftRecovery) { const result=await api.readDraftRecovery();if(result.error)throw Error(result.error);return result; }
    const database=await db();
    return new Promise((resolve,reject)=>{
        const tx=database.transaction('drafts','readonly'),request=tx.objectStore('drafts').getAll();
        request.onsuccess=()=>{database.close();resolve({records:request.result.filter(v=>!v.discarded),errors:[]});};
        request.onerror=()=>{database.close();reject(request.error);};
    });
}
const encodedProjects=new WeakMap<VNProject,string>();
export const serializeDraft = (value:StudioRecovery) => {
    if(!value.baseProject)return encodeRecovery(value);
    let base=encodedProjects.get(value.baseProject);
    if(!base){base=encodeRecovery(value.baseProject);encodedProjects.set(value.baseProject,base);}
    const {baseProject,...draft}=value,encoded=encodeRecovery(draft);
    return encoded.slice(0,-2)+',["baseProject",'+base+']]'+']';
};
export function parseDraft(record:RecoveryRecord):StudioRecovery {
    const value=decodeRecovery(record.data);
    if(!value || typeof value.projectId!=='string'||typeof value.label!=='string'||typeof value.kind!=='string'||!Array.isArray(value.actions)||value.guard?.projectId!==value.projectId||!Array.isArray(value.guard?.path)||value.guard.path.some(k=>typeof k!=='string'||['__proto__','prototype','constructor'].includes(k)))throw Error('Unsupported recovery copy. Keep the original record for inspection.');
    return value;
}
