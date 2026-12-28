const {createDraftRecoveryStore}=require('./draftRecoveryStore.cjs');
function installStudioDrafts(ipcMain,getWindows,directory) {
    const store=createDraftRecoveryStore(directory),active=new Map(),watched=new WeakSet();let projectRecovery;
    const known=sender=>getWindows().find(w=>w&&!w.isDestroyed()&&w.webContents===sender);
    const changed=()=>{for(const win of getWindows())if(win&&!win.isDestroyed()){try{win.webContents.send('studio-drafts-changed');}catch{}}};
    const live=()=>[...active.values()].filter(e=>e.active&&getWindows().some(w=>w&&!w.isDestroyed()&&w.webContents.id===e.owner));
    ipcMain.on('studio-draft-state',(event,message)=>{
        try {
            if(!known(event.sender)||!message||!/^[a-zA-Z0-9_-]{1,120}$/.test(message.id)||!Number.isSafeInteger(message.revision))throw Error('Invalid studio draft owner.');
            if(!watched.has(event.sender)){
                watched.add(event.sender);const owner=event.sender.id;
                const detached=()=>{for(const draft of active.values())if(draft.owner===owner)draft.active=false;changed();};
                event.sender.on('render-process-gone',detached);event.sender.once('destroyed',detached);
            }
            const previous=active.get(message.id);
            if(previous&&previous.owner!==event.sender.id)throw Error('This draft belongs to another window.');
            if(!previous||message.revision>=previous.revision)active.set(message.id,{...message,owner:event.sender.id});
            event.returnValue={success:true};changed();
        }catch(error){event.returnValue={error:String(error)};}
    });
    ipcMain.handle('write-draft-recovery',async(event,record)=>{
        try {
            if(!known(event.sender))throw Error('Unknown editor.');
            const owner=active.get(record.id);
            if(owner&&owner.active&&owner.owner!==event.sender.id)throw Error('Review this draft in its original window.');
            const saved=await store.put(record);projectRecovery?.acknowledge(record);changed();return {record:saved};
        }catch(error){return {error:String(error)};}
    });
    ipcMain.handle('read-draft-recovery',async event=>{
        try {if(!known(event.sender))throw Error('Unknown editor.');const result=await store.list();return {...result,records:[...result.records,...(projectRecovery?.records()||[])],errors:[...result.errors,...(projectRecovery?.errors()||[])],active:live(),owner:event.sender.id};}
        catch(error){return {error:String(error)};}
    });
    ipcMain.on('review-studio-drafts',(event,id)=>{
        if(!known(event.sender))return;
        const draft=active.get(id);
        const win=getWindows().find(w=>w&&!w.isDestroyed()&&w.webContents.id===draft?.owner);
        if(win){win.webContents.send('review-studio-drafts');win.focus();}
    });
    return {
        store,live,changed,setProjectRecovery:value=>{projectRecovery=value;},
        canClose(windows=getWindows()) {
            const owners=new Set(windows.filter(w=>w&&!w.isDestroyed()).map(w=>w.webContents.id));
            const pending=live().filter(e=>owners.has(e.owner));
            if(!pending.length&&(!projectRecovery||projectRecovery.canReplace()))return true;
            void projectRecovery?.retry();
            for(const win of windows)if(win&&!win.isDestroyed())win.webContents.send('review-studio-drafts');
            return false;
        },
    };
}
module.exports={installStudioDrafts};
