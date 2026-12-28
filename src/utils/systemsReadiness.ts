import type {VNProject} from '../types/project';
import type {ReferenceReadinessIssue} from './referenceReadiness';

export function systemsReadiness(project:VNProject):ReferenceReadinessIssue[]{
 const issues:ReferenceReadinessIssue[]=[];
 const warn=(location:string,referencePath:(string|number)[],message:string)=>issues.push({severity:'warning',location,referencePath,message});
 const whole=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
 for(const item of Object.values(project.items??{})){
  const path=['items',item.id],count=project.variables?.[item.countVariableId];
  if(count?.type!=='number')warn(item.name,path,'Choose a number value to track how many of this item the player owns.');
  if(count&&!whole(count.defaultValue))warn(item.name,path,'The starting item count is not a whole number of zero or more. Review it in Systems.');
  if(item.price!==undefined&&!whole(item.price))warn(item.name,path,'Shop prices use whole currency units. Review this price; existing rounding is retained until you edit it.');
  if(item.unique&&Number(count?.defaultValue)>1)warn(item.name,path,'This unique item starts with more than one copy. Choose the intended starting amount.');
 }
 for(const list of Object.values(project.itemCollections??{})){
  const path=['itemCollections',list.id];
  if(list.currencyVariableId&&project.variables?.[list.currencyVariableId]?.type!=='number')warn(list.name,path,'Choose a number value for the shop currency.');
  if(list.sellMultiplier!==undefined&&(!Number.isFinite(list.sellMultiplier)||list.sellMultiplier<0))warn(list.name,path,'The sell rate must be zero or more.');
  const seen=new Set<string>();
  (list.entries??[]).forEach((entry,i)=>{
   const name=project.items?.[entry.itemId]?.name??'Missing item',entryPath=[...path,'entries',i];
   if(seen.has(entry.itemId))warn(list.name,entryPath,`${name} appears more than once in this list.`);seen.add(entry.itemId);
   for(const key of ['startQty','price','restockMin','restockTo'] as const)if(entry[key]!==undefined&&!whole(entry[key]))warn(list.name,entryPath,`${name}: stock, prices and restock amounts must be whole numbers of zero or more.`);
   if(list.restock?.amount==='randomRange'&&(entry.restockMin??0)>(entry.restockTo??entry.startQty??0))warn(list.name,entryPath,`${name}: the smallest restock amount is greater than the largest.`);
  });
 }
 for(const screen of Object.values(project.uiScreens??{}))for(const element of Object.values(screen.elements??{})){
  const e=element as any,path=['uiScreens',screen.id,'elements',element.id];
  if(e.type==='Inventory'){
   if(e.columns!==undefined&&(!Number.isInteger(e.columns)||e.columns<1))warn(screen.name,path,'Inventory columns must be a whole number of one or more.');
   if(e.itemsPerPage!==undefined&&(!Number.isInteger(e.itemsPerPage)||e.itemsPerPage<1))warn(screen.name,path,'Items per page must be a whole number of one or more, or left empty.');
   if(e.slotLayout==='free'&&!e.slotRects?.length)warn(screen.name,path,'This free-layout inventory has no slots. Add slots in the screen editor.');
   
  }
 }
 const appIds=new Set((project.ui?.phoneButtons??[]).map(b=>b.appId));
 if(appIds.has('settings')&&!project.ui?.phoneWallpapers?.length)warn('Phone',['ui','phoneWallpapers'],'The phone Settings app needs at least one wallpaper. Until then, its button returns to Home.');
 if(appIds.has('map')&&!project.maps?.[project.ui?.phoneMapId??''])warn('Phone',['ui','phoneMapId'],'Choose a map for the phone Map app. Until then, its button returns to Home.');
 for(const contact of project.ui?.phoneContacts??[])if(!contact.textConversations?.some(c=>c.conversation?.lines?.length))warn('Phone contacts',['ui','phoneContacts'],'A contact has no scripted text conversation. Adding a contact alone does not create messages; author a conversation or send messages from scene commands.');
 for(const map of Object.values(project.maps??{}))for(const loc of map.locations??[]){
  const path=['maps',map.id,'locations',map.locations.indexOf(loc)];
  if(!Number.isFinite(loc.x)||!Number.isFinite(loc.y)||loc.x<0||loc.x>100||loc.y<0||loc.y>100)warn(map.name,path,`${loc.name}: place this location within the map's 0-100% area.`);
  if(!loc.actions?.length&&!loc.targetSceneId)warn(map.name,path,`${loc.name}: choose what happens when the player travels here.`);
 }
 return issues;
}
