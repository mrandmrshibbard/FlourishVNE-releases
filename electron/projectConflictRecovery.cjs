const {encodeRecovery}=require('./recoveryCodec.cjs');
const {applyProjectChanges}=require('./projectSession.cjs');
function createConflictRecovery(store,notify=()=>{}) {
 const copies=new Map();
 function observe(frame) {
  if(!frame)return;
  for(const conflict of frame.conflicts){
   const id=`conflict-${frame.sessionId}-${conflict.id}`;if(copies.has(id))continue;
   const proposed=applyProjectChanges(frame.project,conflict.changes,true).project;
   const entry={id,revision:1,data:encodeRecovery({projectId:frame.project.id,projectTitle:frame.project.title,
    kind:'project-operation',label:`Pending edit from ${conflict.author}`,
    guard:{projectId:frame.project.id,path:[],value:frame.project},
    actions:[{type:'RESTORE_PROJECT_SNAPSHOT',payload:proposed}],baseProject:frame.project,editorState:{project:proposed,paths:conflict.paths}}),saved:false,error:null};
   copies.set(id,entry);void retain(entry);
  }
 }
 async function retain(entry){try{await store.put(entry);entry.saved=true;entry.error=null;}catch(error){entry.error=String(error);}notify();}
 return {observe,entries:copies,acknowledge:record=>{const entry=copies.get(record.id);if(entry&&record.discarded&&record.revision>entry.revision){entry.saved=true;entry.error=null;}},retry:()=>Promise.all([...copies.values()].filter(e=>!e.saved).map(retain)),
  errors:()=>[...copies.values()].filter(e=>e.error).map(e=>({file:e.id,message:e.error})),
  records:()=>[...copies.values()].filter(e=>!e.saved).map(({id,revision,data})=>({id,revision,data})),
  canReplace:()=>[...copies.values()].every(e=>e.saved)};
}
module.exports={createConflictRecovery};
