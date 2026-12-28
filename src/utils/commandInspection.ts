import type {VNCommand} from '../features/scene/types';
export function inspectionContainers(commands:VNCommand[],selectedIndex:number|null):Set<string>{
 const result=new Set<string>();if(selectedIndex===null||!commands[selectedIndex])return result;
 const contained=new Set([commands[selectedIndex].id]);let changed=true;
 while(changed){changed=false;
  for(let i=0;i<commands.length;i++){
   const command:any=commands[i];if(contained.has(command.id))continue;
   let contains=false,collapsed=false;
   if(command.type==='Group'){contains=(command.commandIds??[]).some((id:string)=>contained.has(id));collapsed=!!command.collapsed;}
   if(command.type==='BranchStart'){
    const end=commands.findIndex((c:any,n)=>n>i&&c.type==='BranchEnd'&&c.branchId===command.branchId);
    contains=end>i&&commands.slice(i+1,end+1).some(c=>contained.has(c.id));collapsed=!!command.isCollapsed;
   }
   if(contains){contained.add(command.id);if(collapsed)result.add(command.id);changed=true;}
  }
 }
 return result;
}
