import {selectedTextReadiness} from '../features/dialogue-effects/readiness';
import {systemsReadiness} from './systemsReadiness';
import {dialogueActionReadiness} from '../features/dialogue-actions/content';
import {characterAuthoringReadiness} from '../features/character-actions/authoring';
import {poseReadiness} from '../features/character/poseReadiness';
import {dressUpReadiness} from '../features/systems/dressUpReadiness';
import type {VNProject} from '../types/project';
import {logicReadiness} from './logicReadiness';
import {inventoryProjectReferences,ReferencePath} from './projectReferences';
export interface ReferenceReadinessIssue {severity:'error'|'warning';message:string;location:string;referencePath:ReferencePath;}
export function referenceReadiness(project:VNProject):ReferenceReadinessIssue[]{
 const index=inventoryProjectReferences(project),issues:ReferenceReadinessIssue[]=systemsReadiness(project);
 for(const ref of index.references){
  if(ref.status!=='missing'&&ref.status!=='ambiguous')continue;
  if(ref.encoding==='token'){issues.push({severity:'warning',message:`Unresolved text token ${ref.token}. If this should display a variable, choose one in References and repair.`,location:ref.label,referencePath:ref.path});continue;}
  const cosmetic=['fonts','poses','expressions','layers','layerAssets','animations','acts','textboxThemes','customTransitions'].includes(ref.target.category);
  issues.push({severity:cosmetic?'warning':'error',message:ref.encoding==='font'?`Font “${ref.value}” has no unique project or included font file. Select a packaged font for consistent offline appearance.`:`${ref.status==='ambiguous'?'Ambiguous':'Missing'} ${ref.target.category} reference: ${ref.target.id}. Choose a replacement in References and repair.`,location:ref.label,referencePath:ref.path});
 }
 for(const root of ['scenes','commonEvents'] as const)for(const [id,owner] of Object.entries(project[root]??{})){
  const stack:{id:string;elseSeen:boolean;index:number}[]=[];
  Object.values(owner.commands??{}).forEach((cmd:any,i)=>{
   const path=[root,id,'commands',i],problem=(message:string)=>issues.push({severity:'error',message,location:`${owner.name} → command ${i+1}`,referencePath:path});
   if(cmd.type==='BranchStart'){if(!cmd.branchId)problem('A branch is missing its identity. Recreate this branch in the command editor.');stack.push({id:cmd.branchId,elseSeen:false,index:i});}
   else if(['BranchElse','BranchElseIf','BranchEnd'].includes(cmd.type)){
    const top=stack.at(-1);if(!top||top.id!==cmd.branchId){problem('A branch boundary does not match its opening branch. Review the command structure.');return;}
    if(cmd.type==='BranchEnd')stack.pop();else{if(top.elseSeen)problem('A branch has another alternative after Else.');if(cmd.type==='BranchElse')top.elseSeen=true;}
   }
  });
  for(const branch of stack)issues.push({severity:'error',message:'A branch has no matching End. Review the command structure.',location:owner.name,referencePath:[root,id,'commands',branch.index]});
 }
 for(const variable of Object.values(project.variables??{})){
  if(variable.type==='number'){
   const bands=Object.values(variable.bands??{}),seenIds=new Set<string>(),seenMin=new Set<number>();
   for(const band of bands){
    if(!Number.isFinite(band.min)||!band.id||seenIds.has(band.id)||seenMin.has(band.min))issues.push({severity:'warning',message:`${variable.name} has a band with a missing/duplicate identity or invalid/duplicate starting number. Review its bands before playing.`,location:'Variables',referencePath:['variables',variable.id,'bands']});
    seenIds.add(band.id);seenMin.add(band.min);
    if(variable.max!==undefined&&band.min>variable.max)issues.push({severity:'warning',message:`The band ${band.name} starts above ${variable.name}'s maximum and cannot be reached.`,location:'Variables',referencePath:['variables',variable.id,'bands']});
   }
  }
  if(variable.type==='number'&&(!Number.isFinite(variable.defaultValue)||(variable.min!==undefined&&!Number.isFinite(variable.min))||(variable.max!==undefined&&!Number.isFinite(variable.max))||(variable.min!==undefined&&variable.max!==undefined&&variable.min>variable.max)||(variable.min!==undefined&&Number(variable.defaultValue)<variable.min)||(variable.max!==undefined&&Number(variable.defaultValue)>variable.max)))issues.push({severity:'error',message:`${variable.name} has invalid numeric bounds or starting value.`,location:'Variables',referencePath:['variables',variable.id]});
 }
 if(project.gameResolution&&(!Number.isFinite(project.gameResolution.width)||!Number.isFinite(project.gameResolution.height)||project.gameResolution.width<=0||project.gameResolution.height<=0))issues.push({severity:'error',message:'Game width and height must be positive numbers.',location:'Settings → General',referencePath:['gameResolution']});
 for(const [id,chapter] of Object.entries(project.chapters?.entries??{})){
  const problem=(message:string,field:string)=>issues.push({severity:'error',message,location:`Chapter: ${chapter.name}`,referencePath:['chapters','entries',id,field]});
  if(!chapter.sceneId)problem('Choose a starting scene for this chapter.','sceneId');
  if(chapter.availability==='whenReached'&&!chapter.unlockVariableId)problem('Choose an unlock variable for this chapter.','unlockVariableId');
  for(const [variableId,value] of Object.entries(chapter.defaultVariables??{})){
   const variable=project.variables[variableId];if(!variable)continue;
   if(typeof value!==variable.type||variable.type==='number'&&(!Number.isFinite(value)||variable.min!==undefined&&Number(value)<variable.min||variable.max!==undefined&&Number(value)>variable.max))problem(`The chapter starting value for ${variable.name} does not match its type or bounds.`,'defaultVariables');
  }
 }
 for(const root of ['cgGallery','musicGallery'] as const)for(const [id,entry] of Object.entries(project[root]?.entries??{}))if(entry.unlockable&&(!entry.unlockVariableId||project.variables[entry.unlockVariableId]?.type!=='boolean'))issues.push({severity:'error',message:`Choose a Boolean unlock variable for ${entry.name}.`,location:root,referencePath:[root,'entries',id,'unlockVariableId']});
 const cycle=project.dayNightCycle;
 const settingsWarning=(message:string,referencePath:ReferencePath)=>issues.push({severity:'warning',message,location:'Settings',referencePath});
 if(project.ui?.saveScreenId&&project.ui.saveScreenId===project.ui.loadScreenId){
  const shared=project.uiScreens?.[project.ui.saveScreenId];
  if(Object.values(shared?.elements??{}).some((e:any)=>e.type==='SaveSlotGrid'&&(!e.slotMode||e.slotMode==='auto')))settingsWarning('Save and Load use the same screen. Choose Save or Load explicitly for each save-slot grid; automatic grids on a shared screen load games.',['ui','saveScreenId']);
 }
 for(const [role,types] of [['saveScreenId',['SaveSlotGrid']],['loadScreenId',['SaveSlotGrid']],['settingsScreenId',['SettingsSlider','SettingsToggle']]] as const){
  const id=project.ui?.[role],screen=id?project.uiScreens?.[id]:undefined;
  if(screen&&!Object.values(screen.elements??{}).some((e:any)=>(types as readonly string[]).includes(e.type)))settingsWarning('This assigned screen has no standard control for its role. Check its custom buttons in a player test, or add the needed controls.',['ui',role]);
 }
 for(const [id,chapter] of Object.entries(project.chapters?.entries??{}))for(const vid of Object.keys(chapter.defaultVariables??{})){
  const v=project.variables[vid];if(v&&(v.scope==='persistent'||v.isInternal))settingsWarning(`The chapter starting value for ${v.name} targets remembered progress or an internal value. Remembered progress is protected; checked Settings behavior also protects internal values.`,['chapters','entries',id,'defaultVariables']);
 }
 if(cycle?.enabled){
  const problem=(message:string,field:string)=>issues.push({severity:'error',message,location:'Settings → Day / Night',referencePath:['dayNightCycle',field]});
  if(!cycle.timeVariableId||project.variables[cycle.timeVariableId]?.type!=='number')problem('Choose a Number variable for the day/night clock.','timeVariableId');
  const clock=project.variables[cycle.timeVariableId??''];
  if(clock?.type==='number'&&(clock.min!==undefined&&clock.min>0||clock.max!==undefined&&clock.max<24))settingsWarning('The linked clock has bounds narrower than 0 through 24 hours. Review its number range before using the day/night clock.',['dayNightCycle','timeVariableId']);
  if(cycle.autoAdvance?.enabled&&(!Number.isFinite(cycle.autoAdvance.secondsPerHour)||cycle.autoAdvance.secondsPerHour<=0))problem('Automatic clock advancement needs a positive number of seconds per hour.','autoAdvance');
  const phases=Object.values(cycle.phases??{}),ids=new Set<string>(),hours=new Set<number>();
  if(!phases.length)problem('Add at least one day/night phase.','phases');
  for(const phase of phases){if(!phase.id||ids.has(phase.id)||!Number.isFinite(phase.atHour)||phase.atHour<0||phase.atHour>24||hours.has(phase.atHour))problem('Day/night phases need distinct identities and distinct hours from 0 to 24.','phases');ids.add(phase.id);hours.add(phase.atHour);}
  if(hours.has(0)&&hours.has(24))settingsWarning('Two phases describe midnight: 0 and 24 are the same hour. Choose different phase hours.',['dayNightCycle','phases']);
 }
 return [...issues,...logicReadiness(project),...dialogueActionReadiness(project),...characterAuthoringReadiness(project),...poseReadiness(project),...dressUpReadiness(project),...selectedTextReadiness(project)];
}
