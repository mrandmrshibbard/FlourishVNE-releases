import {PROJECT_REFERENCE_FIELDS} from './projectReferenceFields';
export const OLD_NOTES=new Set(['metadata','assetStorage']);
export function hasOpaqueAssetConsumers(project:unknown):boolean {
 const populated=(v:unknown)=>typeof v==='string'?!!v.trim():!!v&&typeof v==='object'?Object.keys(v).length>0:!!v;
 if(!project||typeof project!=='object')return false;
 if(Object.entries(project).some(([k,v])=>!PROJECT_REFERENCE_FIELDS.has(k)&&!OLD_NOTES.has(k)&&!!v&&typeof v==='object'&&populated(v)))return true;
 const seen=new Set<object>();
 const walk=(v:unknown,plainCode=false):boolean=>{
  if(!v||typeof v!=='object'||seen.has(v))return false;seen.add(v);
  return Object.entries(v).some(([k,x])=>(!(plainCode&&k==='code')&&/^(?:scripts|plugins|pluginRegistry|pluginStorage|extensions?|code|customCode|javascript)$/i.test(k)&&populated(x))||walk(x,plainCode||k==='languages'||k==='stages'));
 };
 return walk(project);
}
