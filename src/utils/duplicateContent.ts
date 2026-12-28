import { VNScene } from '../features/scene/types';
import { VNUIScreen } from '../features/ui/types';
import {PROJECT_REFERENCE_FIELDS} from './projectReferenceFields';
import {inventoryProjectReferences,replaceProjectReferences} from './projectReferences';
import type { ControlVisual } from '../features/player-controls/types';

const containers = new Set(['commands','elements','hotSpots','hotZoneElements','action','actions','onCloseActions','onEndActions','onComplete','acceptActions','declineActions','endActions','tapActions','slotButtonActions','winCondition','onFinishActions','timeoutActions','onTimeoutActions','options','choices','conversation','callConversation','callConversations','textConversations','conversations','entries','lines','replies','followUps','draggableImageElementRegions','regions','parts','slotDesign','appearanceStates','effects','additionalBackgrounds','modifiers']);
containers.add('controlOwner');
for(const key of ['playerControls','bindings','movements','target','arrival','owner'])containers.add(key);
const localRows = new Set(['options','choices','entries','lines','replies','draggableImageElementRegions','regions','parts','appearanceStates','effects','additionalBackgrounds']);
type Node = Record<string, any>;
export function duplicateControlVisuals<T>(registry: Record<string, ControlVisual> | undefined,
    owners: { scenes?: Map<string, string>; screens?: Map<string, string>; events?: Map<string, string> },
    content: T, fresh: () => string): { content: T; visuals?: Record<string, ControlVisual> } {
    const ids = new Map<string, string>(), visuals: Record<string, ControlVisual> = {};
    for (const visual of Object.values(registry ?? {})) {
        const owner = visual.owner;
        const next = owner.kind === 'scene' ? owners.scenes?.get(owner.sceneId)
            : owner.kind === 'screen' ? owners.screens?.get(owner.screenId)
            : owner.kind === 'event' ? owners.events?.get(owner.commonEventId) : undefined;
        if (!next) continue;
        const id = fresh(); ids.set(visual.id, id);
        visuals[id] = { ...structuredClone(visual), id, owner: owner.kind === 'scene' ? { kind: 'scene', sceneId: next }
            : owner.kind === 'screen' ? { kind: 'screen', screenId: next } : { kind: 'event', commonEventId: next } };
    }
    if (!ids.size) return { content };
    const copy = structuredClone(content);
    walk(copy, node => { if (typeof node.visualId === 'string' && ids.has(node.visualId)) node.visualId = ids.get(node.visualId); });
    return { content: copy, visuals };
}
function walk(value: any, visit: (node: Node, container: string) => void, container = '', ancestors = new Set<object>(), depth = 0) {
    if (!value || typeof value !== 'object') return;
    if (ancestors.has(value) || depth > 80) throw Error('This content is too deeply nested to copy.');
    const next = new Set(ancestors); next.add(value);
    if (Array.isArray(value)) { value.forEach(v => walk(v,visit,['elements','hotSpots','hotZoneElements'].includes(container)?'element':container,next,depth+1)); return; }
    if (['elements','hotSpots','hotZoneElements'].includes(container)) {
        Object.values(value).forEach(v => walk(v,visit,'element',next,depth+1));return;
    }
    visit(value,container);
    for (const [key,child] of Object.entries(value)) if (containers.has(key)||PROJECT_REFERENCE_FIELDS.has(key)&&!['extensions','metadata','plugins','code'].includes(key)) walk(child,visit,key,next,depth+1);
}
function rewrite(copy: Node, commands: Map<string,string>, elements: Map<string,string>, sceneIds: Map<string,string>, screenIds: Map<string,string>, fresh: () => string) {
    const branches = new Map<string,string>(),stacks=new Map<string,string>(),controlIds=new Map<string,string>();
    walk(copy,(node,container)=>{if(['bindings','movements'].includes(container)&&typeof node.id==='string')controlIds.set(node.id,fresh());});
    walk(copy,(node,container)=>{
        if (container === 'commands' && typeof node.id === 'string') node.id = commands.get(node.id) || node.id;
        else if (container === 'element' && typeof node.id === 'string') node.id = elements.get(node.id) || node.id;
        else if (['bindings','movements'].includes(container) && typeof node.id === 'string') node.id = controlIds.get(node.id) ?? fresh();
        else if ((localRows.has(container) || ['RunActionList','DisplayDialogue','ShowCharacter','HideCharacter'].includes(node.type)) && typeof node.id === 'string') node.id = fresh();
        if(typeof node.controlId==='string' && controlIds.has(node.controlId))node.controlId=controlIds.get(node.controlId);
        if (container === 'commands' && typeof node.branchId === 'string') {
            if (!branches.has(node.branchId)) branches.set(node.branchId,fresh());
            node.branchId = branches.get(node.branchId);
        }
        if(container==='modifiers'&&typeof node.stackId==='string'){
            if(!stacks.has(node.stackId))stacks.set(node.stackId,fresh());node.stackId=stacks.get(node.stackId);
        }
        for (const field of ['targetCommandId','commandId']) if (typeof node[field] === 'string' && commands.has(node[field])) node[field] = commands.get(node[field]);
        if (Array.isArray(node.commandIds)) node.commandIds = node.commandIds.map((id:string)=>commands.get(id)||id);
        if (node.type === 'TweenElement' && ['image','text','button','movie'].includes(node.targetType)) node.targetId = commands.get(node.targetId)||node.targetId;
        for (const field of ['targetElementId','elementId']) if (typeof node[field] === 'string' && elements.has(node[field])) node[field] = elements.get(node[field]);
        if (Array.isArray(node.acceptedElementIds)) node.acceptedElementIds = node.acceptedElementIds.map((id:string)=>elements.get(id)||id);
        for (const field of ['targetScreenId','screenId']) if (typeof node[field] === 'string' && screenIds.has(node[field])) node[field] = screenIds.get(node[field]);
        for (const field of ['targetSceneId','sceneId','fallbackSceneId']) if (typeof node[field] === 'string' && sceneIds.has(node[field])) node[field] = sceneIds.get(node[field]);
    });
}
function remapKnownReferences<T>(copy:T,category:string,originalId:string,maps:Record<string,Map<string,string>>):T{
    let shell:any={scenes:{},uiScreens:{},variables:{},characters:{},fonts:{},[category]:{[originalId]:copy}};
    const index=inventoryProjectReferences(shell);
    for(const [kind,map] of Object.entries(maps))for(const [from,to] of map){
        const refs=index.references.filter(r=>r.target.category===kind&&r.target.id===from);
        if(refs.length)shell=replaceProjectReferences(shell,refs,{category:kind,id:to,name:to,path:[],value:{}});
    }
    return shell[category][originalId];
}
export function duplicateSceneContent(original: VNScene, newId: string, fresh: () => string): VNScene {
    return duplicateScenesContent([original], new Map([[original.id, newId]]), fresh)[0];
}
export function duplicateScenesContent(originals: VNScene[], sceneIds: Map<string, string>, fresh: () => string): VNScene[] {
    const copies = structuredClone(originals);
    const commands = new Map<string,string>();
    for (const copy of copies) walk(copy,(node,container)=>{ if (container === 'commands' && typeof node.id === 'string' && !commands.has(node.id)) commands.set(node.id,fresh()); });
    return copies.map(copy => {
        const originalId = copy.id;
        rewrite(copy,commands,new Map(),sceneIds,new Map(),fresh);
        copy=remapKnownReferences(copy,'scenes',originalId,{commands,scenes:sceneIds});
        copy.id = sceneIds.get(originalId)!;copy.name = `${copy.name} (Copy)`;
        return copy;
    });
}
export function duplicateScreenContent(original: VNUIScreen, newId: string, fresh: () => string): VNUIScreen {
    let copy = structuredClone(original);
    const elements = new Map<string,string>();
    walk(copy,(node,container)=>{if (container === 'element' && typeof node.id === 'string' && !elements.has(node.id)) elements.set(node.id,fresh());});
    rewrite(copy,new Map(),elements,new Map(),new Map([[original.id,newId]]),fresh);
    copy=remapKnownReferences(copy,'uiScreens',original.id,{elements,uiScreens:new Map([[original.id,newId]])});
    for (const field of ['elements','hotSpots','hotZoneElements']) if ((copy as any)[field]&&!Array.isArray((copy as any)[field])) (copy as any)[field] = Object.fromEntries(Object.values((copy as any)[field]).map((node:any)=>[node.id,node]));
    copy.id = newId;copy.name = `Copy of ${original.name}`;
    return copy;
}
export function duplicateCommonEventContent<T extends {id:string;name:string;commands:any[]}>(original:T,newId:string,fresh:()=>string):T{
    let copy=structuredClone(original);const commands=new Map<string,string>();
    walk(copy,(node,container)=>{if(container==='commands'&&typeof node.id==='string'&&!commands.has(node.id))commands.set(node.id,fresh());});
    rewrite(copy,commands,new Map(),new Map(),new Map(),fresh);
    const parameters=new Map<string,string>();
    for(const parameter of (copy as any).parameters??[])parameters.set(parameter.id,fresh());
    copy=remapKnownReferences(copy,'commonEvents',original.id,{commands,variables:parameters,commonEvents:new Map([[original.id,newId]])});
    for(const parameter of (copy as any).parameters??[])parameter.id=parameters.get(parameter.id)??parameter.id;
    return {...copy,id:newId,name:`${original.name} (copy)`};
}

export function duplicatePlayerKeyBinding(binding: import('../features/player-controls/types').PlayerKeyBinding, fresh: () => string) {
    const copy = structuredClone(binding);
    rewrite({ bindings: [copy] }, new Map(), new Map(), new Map(), new Map(), fresh);
    return copy;
}
