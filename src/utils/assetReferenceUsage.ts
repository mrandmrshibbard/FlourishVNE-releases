import type {VNProject} from '../types/project';
import {inventoryProjectReferences} from './projectReferences';
export function assetReferenceUsage(project:VNProject,category:string,id:string){
 const index=inventoryProjectReferences(project);
 return index.references.filter(r=>r.target.category===category&&r.target.id===id).map(ref=>{
  const owner=index.definitions.filter(d=>d.path.length&&d.path.every((k,i)=>ref.path[i]===k)).sort((a,b)=>b.path.length-a.path.length)[0];
  return {location:owner?.name??String(ref.path[0]),detail:ref.path.slice(owner?.path.length??1).join(' → '),path:ref.path};
 });
}
