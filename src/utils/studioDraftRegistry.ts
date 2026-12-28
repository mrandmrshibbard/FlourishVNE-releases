import {writeDraftRecord,serializeDraft,type StudioRecovery,type RecoveryRecord} from './draftRecovery';
export interface ActiveStudioDraft {
    id:string;revision:number;data:string;label:string;projectId:string;active:boolean;
    savedRevision:number;savedAt?:number;error?:string;retiring?:boolean;unrecoverable?:boolean;review:()=>void;close:()=>void;prepare?:()=>void;refresh?:()=>void;detached?:boolean;
}
export class StudioDraftRegistry {
    entries=new Map<string,ActiveStudioDraft>();
    private timers=new Map<string,ReturnType<typeof setTimeout>>();
    private jobs=new Map<string,Promise<unknown>>();
    private listeners=new Set<()=>void>();
    private sequence=0;
    constructor(private write:(record:RecoveryRecord)=>Promise<RecoveryRecord>=writeDraftRecord,private publish:(entry:ActiveStudioDraft)=>void=()=>{}) {}
    subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn);};};
    snapshot=()=>this.sequence;
    private changed(entry:ActiveStudioDraft) {this.sequence++;this.publish(entry);this.listeners.forEach(fn=>fn());}
    stage(id:string,value:StudioRecovery,review:()=>void,close:()=>void,prepare?:()=>void,refresh?:()=>void) {
        const data=serializeDraft(value),old=this.entries.get(id);
        if(old&&!old.unrecoverable&&old.data===data) {Object.assign(old,{review,close,prepare,refresh,detached:false});return;}
        const entry:ActiveStudioDraft={id,revision:(old?.revision||0)+1,data,label:value.label,projectId:value.projectId,active:true,savedRevision:old?.savedRevision||0,review,close,prepare,refresh};
        this.entries.set(id,entry);this.changed(entry);
        const timer=this.timers.get(id);if(timer)clearTimeout(timer);
        this.timers.set(id,setTimeout(()=>{this.timers.delete(id);void this.flush(id).catch(()=>{});},750));
    }
    failed(id:string,error:unknown,review:()=>void,close:()=>void) {
        const old=this.entries.get(id);
        const entry:ActiveStudioDraft={...old,id,revision:(old?.revision||0)+1,
            data:old?.data||serializeDraft({projectId:'unknown',projectTitle:'Current project',label:'Studio draft needing attention',kind:'unavailable',guard:{projectId:'unknown',path:['id'],value:'unknown'},actions:[]}),
            label:old?.label||'Studio draft needing attention',projectId:old?.projectId||'unknown',active:true,
            savedRevision:old?.savedRevision||0,unrecoverable:true,error:String(error),review,close};
        if(old?.unrecoverable&&old.error===entry.error)return;
        this.entries.set(id,entry);this.changed(entry);
    }
    detach(id:string) {const entry=this.entries.get(id);if(entry&&!entry.detached){entry.detached=true;this.changed(entry);}void this.flush(id).catch(()=>{});}
    async flush(id:string):Promise<void> {
        const timer=this.timers.get(id);if(timer)clearTimeout(timer);this.timers.delete(id);
        const entry=this.entries.get(id);if(!entry||entry.savedRevision===entry.revision)return;
        if(entry.unrecoverable&&!entry.retiring)throw Error('This draft could not be captured. Return to its studio and export or apply the work before closing.');
        const record={id,revision:entry.revision,data:entry.retiring?'':entry.data,discarded:!!entry.retiring};
        const previous=this.jobs.get(id)||Promise.resolve();
        const job=previous.catch(()=>{}).then(async()=>{
            if(entry.savedRevision>=record.revision)return;
            try {
                const saved=await this.write(record);
                entry.savedRevision=record.revision;entry.savedAt=saved.savedAt;entry.error=undefined;
                if(this.entries.get(id)===entry)this.changed(entry);
            } catch(error) {
                entry.error=String(error);if(this.entries.get(id)===entry)this.changed(entry);throw error;
            }
        });
        this.jobs.set(id,job);await job;
    }
    async finish(id:string,mode:'retain'|'discard'|'applied') {
        if(mode==='retain'){this.entries.get(id)?.prepare?.();this.entries.get(id)?.refresh?.();}
        const entry=this.entries.get(id);if(!entry)return;
        const revision=entry.revision;
        if(mode==='retain') {
            await this.flush(id);
            if(this.entries.get(id)!==entry||entry.revision!==revision)throw Error('The draft changed while its copy was being saved. Review the latest draft.');
            entry.active=false;entry.close();this.changed(entry);return;
        }
        const retired=entry.retiring?entry:{...entry,revision:revision+1,retiring:true,error:undefined};
        this.entries.set(id,retired);
        this.changed(retired);
        await this.flush(id);
        if(this.entries.get(id)!==retired)throw Error('The draft changed while the operation completed. Its newer edits are still available.');
        retired.active=false;this.changed(retired);
    }
    active(projectId?:string){return [...this.entries.values()].filter(e=>e.active&&(!projectId||e.projectId===projectId));}
}
export const studioDrafts=new StudioDraftRegistry(writeDraftRecord,entry=>{
    const api=typeof window!=='undefined'?(window as any).electronAPI:null;
    if(api?.setStudioDraftState) {
        const result=api.setStudioDraftState({id:entry.id,revision:entry.revision,label:entry.label,projectId:entry.projectId,active:entry.active,savedRevision:entry.savedRevision});
        if(result?.error)entry.error=result.error;
    }
});
export const reviewStudioDrafts=()=>window.dispatchEvent(new Event('flourish-review-drafts'));
let projectDirty=()=>false;
export function bindProjectDirty(check:()=>boolean) {projectDirty=check;return ()=>{if(projectDirty===check)projectDirty=()=>false;};}
export const hasProjectEdits=()=>projectDirty();
if(typeof window!=='undefined')window.addEventListener('beforeunload',event=>{
    if(!studioDrafts.active().length)return;
    event.preventDefault();event.returnValue='';
    for(const entry of studioDrafts.active())void studioDrafts.flush(entry.id).catch(()=>{});
});
