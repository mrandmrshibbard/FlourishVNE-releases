import {VNProject} from '../types/project';
import {CATEGORIES,IMPORT_SETTING_FIELDS} from './projectDiff';
import {inventoryProjectReferences,ReferencePath,ReferenceDefinition,targetKey} from './projectReferences';
import {sameProjectValue} from './projectHistory';

export interface EntityRef {category:string;id:string;}
export type ImportMode='add'|'replace';
export interface ImportItem extends EntityRef {name:string;pulledIn:boolean;mode:ImportMode;}
export interface ImportPlan {
 toImport:ImportItem[];
 broken:Array<{fromName:string;refId:string}>;
 retainedConflicts:Array<{fromName:string;category:string;id:string;name:string}>;
}
const recordFor=(p:VNProject,key:string)=>CATEGORIES.find(c=>c.key===key)?.get(p);
const keyFor=(r:EntityRef)=>JSON.stringify([r.category,r.id]);
export function buildIdIndex(p:VNProject):Map<string,string>{const out=new Map<string,string>();for(const c of CATEGORIES)for(const id of Object.keys(c.get(p)??{}))if(!out.has(id))out.set(id,c.key);return out;}
const nameOf=(value:any,id:string)=>String(value?.name??value?.title??value?.label??id);
export function importEntityPath(ref:EntityRef):ReferencePath{return ['projectSettings','catalogSettings'].includes(ref.category)?[ref.id]:['cgGallery','musicGallery','chapters'].includes(ref.category)?[ref.category,'entries',ref.id]:[ref.category,ref.id];}
const within=(p:ReferencePath,root:ReferencePath)=>root.every((k,i)=>p[i]===k);
function entityOwner(def:ReferenceDefinition):EntityRef|null{
 if(!def.path.length)return null;
 const category=String(def.path[0]);
 if(IMPORT_SETTING_FIELDS.includes(category as any))return {category:'projectSettings',id:category};
 return CATEGORIES.some(c=>c.key===category)?{category,id:String(def.path[['cgGallery','musicGallery','chapters'].includes(category)?2:1])}:null;
}
export function computeImportPlan(yours:VNProject,theirs:VNProject,selected:EntityRef[]):ImportPlan{
 const inventory=inventoryProjectReferences(theirs),toImport=new Map<string,ImportItem>(),broken:ImportPlan['broken']=[],retainedConflicts:ImportPlan['retainedConflicts']=[];
 const picked=new Set(selected.map(keyFor)),queue=selected.map(r=>({...r,pulledIn:false})),seen=new Set<string>();
 while(queue.length){
  const ref=queue.shift()!,key=keyFor(ref);if(toImport.has(key))continue;
  const entity=recordFor(theirs,ref.category)?.[ref.id];if(entity===undefined)continue;
  const name=nameOf(entity,ref.id);toImport.set(key,{...ref,name,mode:recordFor(yours,ref.category)?.[ref.id]===undefined?'add':'replace'});
  for(const use of inventory.references.filter(r=>r.encoding!=='media'&&within(r.path,importEntityPath(ref))&&(ref.category!=='catalogSettings'||r.path[1]!=='entries'))){
   const defs=inventory.definitions.filter(d=>targetKey(d)===targetKey(use.target));
   if(use.status!=='resolved'){
    if(use.encoding!=='font'&&!seen.has(key+use.label)){seen.add(key+use.label);broken.push({fromName:name,refId:use.target.id});}continue;
   }
   const dependency=defs[0]&&entityOwner(defs[0]);if(!dependency)continue;
   const depKey=keyFor(dependency);if(depKey===key||picked.has(depKey))continue;
   const own=recordFor(yours,dependency.category)?.[dependency.id],incoming=recordFor(theirs,dependency.category)?.[dependency.id];
   if(own===undefined){if(!toImport.has(depKey))queue.push({...dependency,pulledIn:true});}
   else if(!sameProjectValue(own,incoming)&&!seen.has(key+depKey)){seen.add(key+depKey);retainedConflicts.push({fromName:name,...dependency,name:nameOf(own,dependency.id)});}
  }
 }
 if(yours.runtimeLifecycle!==theirs.runtimeLifecycle&&toImport.size&&!picked.has(keyFor({category:'projectSettings',id:'runtimeLifecycle'})))retainedConflicts.push({fromName:'Imported saved interactions',category:'projectSettings',id:'runtimeLifecycle',name:'Different save restoration behavior: review in Settings before playing imported content'});
 if(yours.runtimeRules!==theirs.runtimeRules&&toImport.size&&!picked.has(keyFor({category:'projectSettings',id:'runtimeRules'})))retainedConflicts.push({fromName:'Imported story logic',category:'projectSettings',id:'runtimeRules',name:'Different story logic rules: review in Settings before playing imported content'});
 return {toImport:[...toImport.values()],broken,retainedConflicts};
}
export function applyImport(yours:VNProject,theirs:VNProject,selected:EntityRef[]):VNProject{
 const merged=structuredClone(yours) as any;
 for(const ref of selected){const source=recordFor(theirs,ref.category)?.[ref.id];if(source===undefined)continue;
  if(ref.category==='projectSettings'){if(IMPORT_SETTING_FIELDS.includes(ref.id as any))merged[ref.id]=structuredClone(source);}
  else if(ref.category==='catalogSettings'){merged[ref.id]={...structuredClone(source),entries:merged[ref.id]?.entries??{}};}
  else if(['cgGallery','musicGallery','chapters'].includes(ref.category)){
   merged[ref.category]??=ref.category==='cgGallery'?{entries:{},unlockScope:'global',columns:4}:{entries:{}};
   merged[ref.category].entries??={};merged[ref.category].entries[ref.id]=structuredClone(source);
  }else{merged[ref.category]??={};merged[ref.category][ref.id]=structuredClone(source);}
 }
 return merged;
}
