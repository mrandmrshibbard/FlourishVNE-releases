export interface MissingMediaSource {archivePath:string;referencePath:(string|number)[];sourceValue:string;}
export interface MissingMediaReport {recordedAt:string;paths:string[];sources?:MissingMediaSource[];}
const memory=new Map<string,MissingMediaReport>();
const key=(id:string)=>`flourish:missing-media:${id}`;
export function recordMissingMedia(projectId:string,paths:string[],sources:MissingMediaSource[]=[]){
 const report={recordedAt:new Date().toISOString(),paths:[...new Set(paths)],sources};memory.set(projectId,report);
 try{localStorage.setItem(key(projectId),JSON.stringify(report));}catch{}
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('flourish:missing-media',{detail:projectId}));
}
export function readMissingMedia(projectId:string):MissingMediaReport|null{
 try{const text=localStorage.getItem(key(projectId));if(text){const value=JSON.parse(text);if(typeof value.recordedAt==='string'&&Array.isArray(value.paths)&&value.paths.every((p:unknown)=>typeof p==='string'))return value;}}catch{}
 return memory.get(projectId)??null;
}
