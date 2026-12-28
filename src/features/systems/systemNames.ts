import type {VNProject} from '../../types/project';
export function unusedSystemVariableName(project:VNProject,base:string,also:Iterable<string>=[]):string{
 const names=new Set([...Object.values(project.variables).map(v=>v.name),...also].map(n=>n.toLocaleLowerCase()));
 let name=base,index=2;while(names.has(name.toLocaleLowerCase()))name=`${base} (${index++})`;
 return name;
}
export function galleryUnlockName(project:VNProject,prefix:string,entryName:string,taken:Iterable<string>=[]):string{
 const own=Array.from((entryName||'').replace(/[^\p{L}\p{M}\p{N} _-]/gu,'')).slice(0,30).join('').trim();
 return unusedSystemVariableName(project,`${prefix}: ${own}`.trim(),taken);
}
