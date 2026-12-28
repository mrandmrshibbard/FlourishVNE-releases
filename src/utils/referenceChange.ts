import type {VNProject} from '../types/project';
import {sameProjectValue} from './projectHistory';
import {inventoryProjectReferences, projectDefinitions, targetKey, referenceValue, replaceProjectReferences, ReferenceDefinition, ProjectReference} from './projectReferences';
import {isOwnLayerLinkPath,isOwnPoseArtPath} from '../features/character/layerLinks';

export interface ReferenceImpact { target:ReferenceDefinition; reason:'delete'|'rename'|'type'; references:ProjectReference[]; after?:ReferenceDefinition; }
export interface ReferenceChange { before:VNProject; candidate:VNProject; impacts:ReferenceImpact[]; }
const within=(path:(string|number)[],parent:(string|number)[])=>parent.length<=path.length&&parent.every((v,i)=>v===path[i]);
export function reviewReferenceChange(before:VNProject,candidate:VNProject):ReferenceChange {
    const inventory=inventoryProjectReferences(before);
    const next=new Map(projectDefinitions(candidate).map(d=>[targetKey(d),d]));
    const removed=inventory.definitions.filter(d=>!next.has(targetKey(d)));
    const goneLayers=new Set(removed.filter(d=>d.category==='layers').map(d=>`${d.owner}/${d.id}`));
    const gonePoses=new Set(removed.filter(d=>d.category==='poses').map(d=>`${d.owner}/${d.id}`));
    const partOfDelete=(r:ProjectReference)=>{
        if(r.path[0]==='itemCollections'&&r.path[2]==='entries'){
            const collection=String(r.path[1]),itemId=before.itemCollections?.[collection]?.entries?.[Number(r.path[3])]?.itemId;
            const left=candidate.itemCollections?.[collection]?.entries;
            return !!left&&!left.some(e=>e.itemId===itemId);
        }
        if(r.path[0]!=='characters')return false;
        const own=String(r.path[1]);
        if(r.path.length===3&&r.path[2]==='startPoseId')return r.target.category==='poses'&&gonePoses.has(`${own}/${r.target.id}`)&&candidate.characters?.[own]?.startPoseId!==r.value;
        if(r.target.category==='poses'&&isOwnPoseArtPath(r.path))return r.target.owner===own&&gonePoses.has(`${own}/${r.target.id}`);
        const layer=r.target.category==='layers'?`${r.target.owner}/${r.target.id}`:r.target.category==='layerAssets'?String(r.target.owner):null;
        return !!layer&&layer.split('/')[0]===own&&goneLayers.has(layer)&&isOwnLayerLinkPath(r.path);
    };
    const impacts:ReferenceImpact[]=[];
    for(const target of inventory.definitions){
        const replacement=next.get(targetKey(target));
        const reason=!replacement?'delete':target.category==='variables'&&target.value.type!==replacement.value.type?'type':target.category==='variables'&&target.name!==replacement.name?'rename':null;
        if(!reason)continue;
        const references=inventory.references.filter(r=>targetKey(r.target)===targetKey(target)&&!removed.some(d=>d.path.length&&within(r.path,d.path))&&!partOfDelete(r)).map(r=>{
            const owner=inventory.definitions.filter(d=>d.path.length&&within(r.path,d.path)&&next.has(targetKey(d))).sort((a,b)=>b.path.length-a.path.length)[0];
            if(!owner)return r;
            const path=[...next.get(targetKey(owner))!.path,...r.path.slice(owner.path.length)];
            return {...r,beforePath:r.path,path,label:path.map(String).join(' → ')};
        });
        if(reason==='rename'&&!references.some(r=>r.encoding==='token'))continue;
        if(removed.some(d=>d!==target&&within(target.path,d.path))&&!references.length)continue;
        impacts.push({target,reason,references,after:replacement});
    }
    return {before,candidate,impacts};
}
export interface ReferenceDecision { policy:'keep'|'replace'; replacementKey?:string; }
export function replacementOwner(review:ReferenceChange,decisions:Record<string,ReferenceDecision>,target:ReferenceDefinition):string|undefined {
    if(!target.owner)return undefined;
    const definitions=projectDefinitions(review.candidate);
    const selected=(category:string,id:string,owner?:string)=>{
        const choice=decisions[targetKey({category,id,owner})];
        return choice?.policy==='replace'?definitions.find(d=>targetKey(d)===choice.replacementKey)?.id:undefined;
    };
    if(['expressions','poses','layers','animations','layerAssets'].includes(target.category)){
        const [character,layer]=target.owner.split('/');
        return [selected('characters',character)??character,...(layer?[selected('layers',layer,character)??layer]:[])].join('/');
    }
    if(target.category==='bands')return selected('variables',target.owner)??target.owner;
    if(target.category==='elements')return selected('uiScreens',target.owner)??target.owner;
    if(['commands','labels'].includes(target.category))return selected('scenes',target.owner)??selected('commonEvents',target.owner)??target.owner;
    return target.owner;
}
export function applyReferenceChange(current:VNProject,review:ReferenceChange,decisions:Record<string,ReferenceDecision>):VNProject {
    if(!sameProjectValue(current,review.before))throw Error('The project changed. Review its current references before applying this operation.');
    let next=review.candidate;
    const definitions=projectDefinitions(next);
    const rewrites:{ref:ProjectReference;replacement:ReferenceDefinition}[]=[];
    for(const impact of review.impacts){
        const choice=decisions[targetKey(impact.target)];if(!choice)throw Error('Choose a policy for each affected definition');
        if(choice.replacementKey==='__renamed__'&&impact.after&&impact.target.name!==impact.after.name){
            rewrites.push(...impact.references.filter(r=>r.encoding==='token').map(ref=>({ref,replacement:impact.after!})));
            continue;
        }
        if(impact.reason==='delete')for(const ref of impact.references){
            if(!sameProjectValue(referenceValue(review.candidate,ref.path),referenceValue(current,ref.beforePath??ref.path)))throw Error('This operation also rewrites a surviving reference. Cancel and repair its uses first.');
        }
        if(choice.policy==='replace'){
            const replacement=definitions.find(d=>targetKey(d)===choice.replacementKey);
            if(!replacement||replacement.category!==impact.target.category||targetKey(replacement)===targetKey(impact.target))throw Error('Choose an existing replacement of the same kind');
            if(replacement.category==='variables'&&replacement.value.type!==impact.target.value.type)throw Error('Choose a variable with the same type');
            if(impact.target.owner&&replacement.owner!==replacementOwner(review,decisions,impact.target))throw Error('Choose a child belonging to the selected replacement owner.');
            rewrites.push(...impact.references.map(ref=>({ref,replacement})));
        }
    }
    rewrites.sort((a,b)=>Number(a.ref.encoding==='key')-Number(b.ref.encoding==='key')||b.ref.path.length-a.ref.path.length);
    for(const {ref,replacement} of rewrites)next=replaceProjectReferences(next,[ref],replacement);
    return next;
}

export function variableTypeDefault(value:unknown,type:string):string|number|boolean {
    if(type==='string')return String(value??'');
    if(type==='number'){const n=typeof value==='string'&&value.trim()===''?NaN:Number(value);if(!Number.isFinite(n))throw Error('Enter a numeric starting value before changing this variable to Number.');return n;}
    if(type==='boolean'){
        if(value===true||value===false)return value;if(value===1||value==='1')return true;if(value===0||value==='0'||value==='')return false;
        if(typeof value==='string'&&/^(true|false|yes|no)$/i.test(value.trim()))return /^(true|yes)$/i.test(value.trim());
        throw Error('Choose an explicit Yes/No starting value before changing this variable to Boolean.');
    }
    throw Error('Unsupported variable type');
}

export function variableOwners(project:VNProject,id:string):string[]{
    const owners:string[]=[];
    for(const character of Object.values(project.characters??{}))for(const layer of Object.values(character.layers??{}))if(layer.outfitVariableId===id)owners.push(`Outfit: ${character.name} / ${layer.name}`);
    if(project.dayNightCycle?.timeVariableId===id)owners.push('Settings: Day / Night cycle');
    for(const stat of Object.values(project.stats??{}))if(Object.values({...stat.retainedVariableIds,...stat.variableIds}).includes(id))owners.push(`Stat: ${stat.name}`);
    for(const item of Object.values(project.items??{}))if(item.countVariableId===id)owners.push(`Item: ${item.name}`);
    for(const col of Object.values(project.itemCollections??{}))if((col.entries??[]).some(e=>e.countVariableId===id))owners.push(`Collection: ${col.name}`);
    return owners;
}
export function statVariableOwner(project:VNProject,id:string){return Object.values(project.stats??{}).find(stat=>Object.values({...stat.retainedVariableIds,...stat.variableIds}).includes(id));}
