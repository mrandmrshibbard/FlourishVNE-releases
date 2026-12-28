import { VNID } from '../types';
import { VNProject } from '../types/project';
import { hasUnsavedWork } from './unsavedWork';

const DB_NAME = 'flourish-vne';
const DB_VERSION = 1;
const PROJECT_STORE = 'projects';
const META_STORE = 'metadata';

export interface RecentProjectInfo {
    id: VNID;
    title: string;
    lastOpened: number;
}

export interface AutoSaveMeta {
    key: string;
    projectId: VNID;
    title: string;
    savedAt: number;
    isAutoSave: boolean;
    isCheckpoint?: boolean;
    promotedAt?:number;
    isRetained?:boolean;
    sourceKey?:string;
    unsaved?:boolean;
    session?:string;
    setAside?:boolean;
}

export interface RecoveryNote {session:string;unsaved:boolean;}

const MAX_SET_ASIDE = 10;

const CHECKPOINT_INTERVAL_MS = 10 * 60 * 1000;

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(PROJECT_STORE)) {
                db.createObjectStore(PROJECT_STORE);
            }
            if (!db.objectStoreNames.contains(META_STORE)) {
                db.createObjectStore(META_STORE);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

const startedSessions=new Set<string>();

export async function saveProjectToIDB(project: VNProject,note?:RecoveryNote): Promise<{setAside:AutoSaveMeta[]}> {
    const db=await openDB(),tx=db.transaction([PROJECT_STORE,META_STORE],'readwrite');
    const projects=tx.objectStore(PROJECT_STORE),metas=tx.objectStore(META_STORE),key=`autosave:${project.id}`,checkpointKey=key+':checkpoint';
    const checkpoint=metas.get(checkpointKey),previous=projects.get(key),previousMeta=metas.get(key);
    const opening=!!note&&!startedSessions.has(note.session),checkpointProject=opening?projects.get(checkpointKey):null,all=opening?metas.getAll():null;
    const setAside:AutoSaveMeta[]=[];
    let reads=0;
    const ready=()=>{
        if(++reads!==(opening?5:3))return;
        const now=Date.now(),existing=checkpoint.result as AutoSaveMeta|undefined,left=previousMeta.result as AutoSaveMeta|undefined;
        if(opening&&left&&left.session!==note!.session&&hasUnsavedWork(left)){
            const kept=(all!.result as AutoSaveMeta[]).filter(m=>m.projectId===project.id&&m.isRetained);
            for(const [meta,copy] of [[left,previous.result],[existing,checkpointProject!.result]] as Array<[AutoSaveMeta|undefined,VNProject|undefined]>){
                if(!meta||!copy||!hasUnsavedWork(meta)||alreadyKept(kept,meta))continue;
                const aside={...meta,key:'recovery:'+project.id+':'+crypto.randomUUID(),isRetained:true,sourceKey:meta.key,setAside:true};
                projects.add(copy,aside.key);metas.add(aside,aside.key);setAside.push(aside);
            }
            const surplus=[...kept.filter(m=>m.setAside),...setAside].sort((a,b)=>b.savedAt-a.savedAt).slice(MAX_SET_ASIDE);
            for(const old of surplus){projects.delete(old.key);metas.delete(old.key);}
        }
        if(previous.result&&(!existing||now-(existing.promotedAt??existing.savedAt)>=CHECKPOINT_INTERVAL_MS)){
            projects.put(previous.result,checkpointKey);
            metas.put({key:checkpointKey,projectId:project.id,title:previous.result.title||'Untitled Project',savedAt:left?.savedAt??now,promotedAt:now,isAutoSave:true,isCheckpoint:true,unsaved:left?.unsaved,session:left?.session} satisfies AutoSaveMeta,checkpointKey);
        }
        projects.put(project,key);metas.put({key,projectId:project.id,title:project.title||'Untitled Project',savedAt:now,isAutoSave:true,unsaved:note?.unsaved,session:note?.session} satisfies AutoSaveMeta,key);
    };
    checkpoint.onsuccess=ready;previous.onsuccess=ready;previousMeta.onsuccess=ready;if(checkpointProject&&all){checkpointProject.onsuccess=ready;all.onsuccess=ready;}
    return new Promise((resolve,reject)=>{tx.oncomplete=()=>{db.close();if(note)startedSessions.add(note.session);resolve({setAside});};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('Recovery write was interrupted.'));};});
}

const alreadyKept=(kept:AutoSaveMeta[],meta:AutoSaveMeta)=>kept.some(m=>m.savedAt===meta.savedAt);

export async function retainRecoveryForOpen(key:string):Promise<{project:VNProject;meta:AutoSaveMeta}|null>{
    const db=await openDB(),tx=db.transaction([PROJECT_STORE,META_STORE],'readwrite');
    const projects=tx.objectStore(PROJECT_STORE),metas=tx.objectStore(META_STORE);
    const selected=projects.get(key),selectedMeta=metas.get(key),all=metas.getAll();let reads=0;
    const ready=()=>{if(++reads!==3||!selected.result||!selectedMeta.result)return;
        const kept=(all.result as AutoSaveMeta[]).filter(meta=>meta.projectId===selected.result.id&&meta.isRetained);
        for(const meta of all.result as AutoSaveMeta[]){
            if(meta.projectId!==selected.result.id||!meta.isAutoSave||meta.isRetained||alreadyKept(kept,meta))continue;
            const source=projects.get(meta.key);source.onsuccess=()=>{if(!source.result)return;const retainedKey='recovery:'+meta.projectId+':'+crypto.randomUUID();projects.add(source.result,retainedKey);metas.add({...meta,key:retainedKey,isRetained:true,sourceKey:meta.key},retainedKey);};
        }
    };
    selected.onsuccess=ready;selectedMeta.onsuccess=ready;all.onsuccess=ready;
    return new Promise((resolve,reject)=>{tx.oncomplete=()=>{db.close();resolve(selected.result&&selectedMeta.result?{project:selected.result,meta:selectedMeta.result}:null);};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('The alternative recovery copies could not be retained.'));};});
}

export async function loadProjectByKey(key: string): Promise<VNProject | null> {
    const db = await openDB();
    const tx = db.transaction(PROJECT_STORE, 'readonly');
    const request = tx.objectStore(PROJECT_STORE).get(key);
    return new Promise((resolve, reject) => {
        request.onsuccess = () => { db.close(); resolve(request.result || null); };
        request.onerror = () => { db.close(); reject(request.error); };
    });
}

export async function loadProjectFromIDB(projectId: VNID): Promise<VNProject | null> {
    const db = await openDB();
    const tx = db.transaction(PROJECT_STORE, 'readonly');
    const store = tx.objectStore(PROJECT_STORE);
    const key = `autosave:${projectId}`;
    const request = store.get(key);

    return new Promise((resolve, reject) => {
        request.onsuccess = () => {
            db.close();
            resolve(request.result || null);
        };
        request.onerror = () => {
            db.close();
            reject(request.error);
        };
    });
}

export async function getAutoSaveMetadata(): Promise<AutoSaveMeta[]> {
    const db = await openDB();
    const tx = db.transaction(META_STORE, 'readonly');
    const store = tx.objectStore(META_STORE);
    const request = store.getAll();

    return new Promise((resolve, reject) => {
        request.onsuccess = () => {
            db.close();
            const metas = (request.result as AutoSaveMeta[]).filter(m => m.isAutoSave);
            metas.sort((a, b) => b.savedAt - a.savedAt);
            resolve(metas);
        };
        request.onerror = () => {
            db.close();
            reject(request.error);
        };
    });
}

export async function deleteAutoSave(projectId: VNID): Promise<void> {
    const db = await openDB();
    const tx = db.transaction([PROJECT_STORE, META_STORE], 'readwrite');
    const metas=tx.objectStore(META_STORE).getAll();
    metas.onsuccess=()=>{for(const meta of metas.result as AutoSaveMeta[])if(meta.projectId===projectId&&meta.isAutoSave){tx.objectStore(PROJECT_STORE).delete(meta.key);tx.objectStore(META_STORE).delete(meta.key);}};

    return new Promise((resolve, reject) => {
        tx.oncomplete = () => {
            db.close();
            resolve();
        };
        tx.onerror = () => {
            db.close();
            reject(tx.error);
        };
    });
}

export async function getAllAutoSavedProjects(): Promise<Array<{meta:AutoSaveMeta;project:VNProject}>> {
    const metas=await getAutoSaveMetadata();
    const copies=await Promise.all(metas.map(async meta=>({meta,project:await loadProjectByKey(meta.key)})));
    return copies.filter((copy):copy is {meta:AutoSaveMeta;project:VNProject}=>copy.project!==null);
}
