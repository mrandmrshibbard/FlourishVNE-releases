import { characterEffectLabel, groupTextView } from '../features/dialogue-effects/groups';
import { startOfText } from '../features/dialogue-effects/model';
import {localizeDiagnosticMessage} from './localizeDiagnosticMessage';
import type {VNProject} from '../types/project';
import type {ReferenceDefinition,ReferencePath,ProjectReference} from './projectReferences';
import {referenceValue} from './projectReferences';
import type {ReferenceReadinessIssue} from './referenceReadiness';

export type ReferenceTranslate=(key:string,fallback:string,values?:Record<string,string>)=>string;
const fallback:ReferenceTranslate=(_key,text,values)=>text.replace(/\{\{(\w+)\}\}/g,(token,key)=>values?.[key]??token);
const words=(value:string)=>value.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_-]/g,' ').replace(/^./,c=>c.toUpperCase());
const excerpt=(value:unknown)=>typeof value==='string'?startOfText(value.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim(),85):'';
const names:Record<string,string>={scenes:'Scene',commonEvents:'Common event',uiScreens:'Screen',elements:'Element',commands:'Command',images:'Image',backgrounds:'Background',videos:'Video',audio:'Audio',variables:'Variable',characters:'Character',items:'Item',itemCollections:'Collection',stats:'Stat',maps:'Map',miniGames:'Mini-game',textboxThemes:'Dialogue theme',customTransitions:'Transition',fonts:'Font',labels:'Label',expressions:'Expression',poses:'Pose',layers:'Layer',layerAssets:'Layer artwork',animations:'Animation',bands:'Band',chapters:'Chapter',cgGallery:'Art gallery',musicGallery:'Music gallery',ui:'In-game UI',dayNightCycle:'Day / Night',buildOptions:'Build settings',playerSaveThumbnail:'Save thumbnails'};
const listNames:Record<string,string>={commandIds:'Command in this group',actions:'Action',conditions:'Condition',onComplete:'Action when finished',onCloseActions:'Action when closed',timeoutActions:'Action when time runs out',options:'Choice',replies:'Reply',acceptedElementIds:'Accepted element'};
export const referenceKind=(category:string,t:ReferenceTranslate=fallback)=>t('ui:referenceUx.kind.'+category,names[category]??words(category));
export const commandTypeName=(type:string,t:ReferenceTranslate=fallback)=>type==='RunActionList'?t('ui:orderedActions.title','Actions in order'):t('commands:names.'+type,words(type));
export function commandDescription(project:VNProject,command:any,t:ReferenceTranslate=fallback):string{
 if(!command)return t('ui:referenceUx.unavailableCommand','Command no longer available');
 const type=commandTypeName(command.type??'Command',t);
 let detail=excerpt(command.name||command.label||command.title);
 if(command.type==='Dialogue')detail=`${characterEffectLabel(project.characters?.[command.characterId])||t('ui:referenceUx.narrator','Narrator')}: “${excerpt(groupTextView(command.text,command.textEffectGroups).text)}”`;
 else if(command.text&&!detail)detail=`“${excerpt(groupTextView(command.text,command.textEffectGroups).text)}”`;
 if(!detail)for(const [key,collection] of Object.entries({imageId:'images',backgroundId:'backgrounds',videoId:'videos',audioId:'audio',characterId:'characters',variableId:'variables',targetSceneId:'scenes',sceneId:'scenes',screenId:'uiScreens',commonEventId:'commonEvents',itemId:'items'})){
  const name=(project as any)[collection]?.[command[key]]?.name;if(name){detail=excerpt(name);break;}
 }
 return detail?`${type} — ${detail}`:type;
}
export function referenceLocation(project:VNProject,path:ReferencePath,t:ReferenceTranslate=fallback):string{
 const [root,id,field,entry]=path;const parts:string[]=[];
 const owner=(project as any)[root]?.[id];
 if(['scenes','commonEvents'].includes(String(root))){
  parts.push(`${referenceKind(String(root),t)}: ${owner?.name||t('ui:referenceUx.unnamed','Untitled')}`);
  if(field==='commands'&&entry===undefined)parts.push(t('ui:clarity.location.commands','Command list'));
  else if(field==='commands'){
   const commands=owner?.commands??[],command=commands[entry!];
   const index=Array.isArray(commands)?Number(entry):Object.keys(commands).indexOf(String(entry));
   parts.push(`${t('ui:referenceUx.command','Command')} ${index+1}: ${commandDescription(project,command,t)}`);
  }
 }else if(root==='uiScreens'){
  parts.push(`${referenceKind('uiScreens',t)}: ${owner?.name||t('ui:referenceUx.unnamed','Untitled')}`);
  if(['elements','hotSpots','hotZoneElements'].includes(String(field))){
   if(entry===undefined)parts.push(t('ui:clarity.location.elements','Element list'));
   else {const element=owner?.[field!]?.[entry!];parts.push(`${commandTypeName(element?.type??'Element',t)}: ${excerpt(element?.name||element?.text||element?.label)||t('ui:referenceUx.unnamed','Untitled')}`);}
  }
 }else{
  const named=root==='characters'?characterEffectLabel(owner):owner?.name??owner?.label??owner?.title;
  parts.push(referenceKind(String(root),t)+(named?`: ${excerpt(named)}`:''));
  if(root==='characters'&&['expressions','animations','poses','layers'].includes(String(field))&&entry!==undefined&&path.length>4){
   const item=owner?.[field!]?.[entry!];
   parts.push(`${referenceKind(String(field),t)}: ${excerpt(item?.name)||t('ui:referenceUx.unnamed','Untitled')}`);
  }
 }
 for(let i=4;i<path.length;i++)if(typeof path[i]==='number'){
  const item=referenceValue(project,path.slice(0,i+1));
  const list=String(path[i-1]);
  parts.push(`${t('ui:referenceUx.list.'+list,listNames[list]??words(list.replace(/Ids?$/,'')))} ${Number(path[i])+1}${item?.type?`: ${commandTypeName(item.type,t)}`:''}`);
 }
 const last=path.at(-1);
 const pickedFrom=typeof last==='string'&&path.length>4&&['layerConfiguration','layerAssets','layerOverrides'].includes(String(path.at(-2)))
  ?(root==='characters'?owner:project.characters?.[referenceValue(project,path.slice(0,-2))?.characterId]):undefined;
 if(pickedFrom?.layers&&typeof last==='string'){
  const layer=pickedFrom.layers[last];
  parts.push(layer?`${referenceKind('layers',t)}: ${excerpt(layer.name)||t('ui:referenceUx.unnamed','Untitled')}`:t('ui:referenceUx.deletedLayer','Layer (deleted)'));
 }else if(typeof last==='string'&&(path.length>4||root==='ui'&&path.length>1)){
  const label=words(last.replace(/Ids?$/,''));parts.push(t('ui:referenceUx.field.'+last,label));
 }
 return parts.join(' › ');
}
export function definitionLabel(project:VNProject,definition:ReferenceDefinition,t:ReferenceTranslate=fallback):string{
 if(['commands','labels'].includes(definition.category)){
  const commands=referenceValue(project,definition.path.slice(0,3))??[];
  const index=Object.values<any>(commands).findIndex(c=>definition.category==='labels'?c.labelId===definition.id:c.id===definition.id);
  const key=Array.isArray(commands)?index:Object.keys(commands)[index];
  return referenceLocation(project,index>=0?[...definition.path.slice(0,3),key]:definition.path,t);
 }
 if(definition.category==='elements')return referenceLocation(project,definition.path,t);
 const name=definition.name===definition.id?t('ui:referenceUx.unnamed','Untitled'):definition.name;
 const owner=definition.owner?referenceLocation(project,definition.path.slice(0,2),t):'';
 return `${owner?owner+' › ':''}${referenceKind(definition.category,t)}: ${name}`;
}
export function readinessMessage(issue:ReferenceReadinessIssue,reference:ProjectReference|undefined,t:ReferenceTranslate=fallback):string{
 if(!reference)return setupMessage(issue.message,t);
 if(reference.encoding==='token')return t('ui:referenceUx.missingVariableText','This text includes a variable that could not be found. Choose which variable its text should display.');
 if(reference.encoding==='font')return t('ui:referenceUx.missingFont','The selected font is unavailable or has more than one match. Choose an included font so the text looks right offline.');
 return `${referenceKind(reference.target.category,t)}: ${reference.status==='ambiguous'?t('ui:referenceUx.ambiguous','more than one item matches this choice. Choose the intended item.'):t('ui:referenceUx.missing','the selected item could not be found. Choose another item or review the command that uses it.')}`;
}
export function openReferenceLocation(path:ReferencePath,onClose:()=>void){onClose();window.dispatchEvent(new CustomEvent('flourish:reference-location',{detail:path}));}
export function setupMessage(message:string,t:ReferenceTranslate=fallback):string{
 switch(message){
  case 'A branch is missing its identity. Recreate this branch in the command editor.':return t('ui:clarity.setup.branchMissing','This branch is incomplete. Open its scene or event and review the branch before using it in your story.');
  case 'A branch boundary does not match its opening branch. Review the command structure.':return t('ui:clarity.setup.branchMismatch','An Else or End Branch does not match the branch above it. Open this part of the story and check its branch layout.');
  case 'A branch has another alternative after Else.':return t('ui:clarity.setup.afterElse','This branch has another alternative after Else. Else must be the last alternative.');
  case 'A branch has no matching End. Review the command structure.':return t('ui:clarity.setup.noEnd','This branch has no End Branch command. Review where the branch should finish.');
  case 'Every choice option could be hidden. Configure “When no options are available” with an authored recovery.':return t('ui:clarity.setup.emptyChoice','All answers to this choice could be hidden by their conditions. In When no options are available, choose whether the story should continue or show an extra answer.');
  case 'The random range needs ordered finite endpoints. Choose Decimals for fractional endpoints.':return t('ui:clarity.setup.random','Enter a valid minimum and maximum for the random value, with the minimum no higher than the maximum. Choose Decimals if you want values between whole numbers.');
  case 'The slider needs an increasing finite range and a positive value increment.':return t('ui:clarity.setup.slider','Set the slider’s maximum higher than its minimum, and choose a step size greater than zero.');
  default:return localizeDiagnosticMessage(message,t);
 }
}
