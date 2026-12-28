import type {VNProject} from '../types/project';
import fontManifest from '../vendor/offline/fonts/manifest.json';
import {PROJECT_REFERENCE_FIELDS} from './projectReferenceFields';

export type ReferencePath = (string | number)[];
export interface ReferenceTarget { category: string; id: string; owner?: string; }
export interface ReferenceDefinition extends ReferenceTarget { path: ReferencePath; name: string; value: any; }
export interface ProjectReference {
    path: ReferencePath; target: ReferenceTarget; encoding: 'id' | 'key' | 'token' | 'custom' | 'font' | 'media';
    value: string; status: 'resolved' | 'missing' | 'ambiguous' | 'external';
    token?: string; label: string; beforePath?: ReferencePath; allowedCategories?:string[];
}
export const REFERENCE_COLLECTIONS = ['scenes','characters','backgrounds','images','audio','videos','uiScreens','variables','commonEvents','items','itemCollections','stats','textboxThemes','fonts','customTransitions','acts','maps','miniGames','scripts','controlVisuals','particleEffects'] as const;
const records = new Set(['elements','layers','assets','poses','expressions','animations','poseArt','optionMeta','variants','variableIds','layerVariableMap','defaultVariables','chapterDefaults']);
const containers = new Set(`commands conditions liveConditions waitConditions showConditions disabledConditions actions action onClick onSuccess onFailure onComplete onEndActions onCloseActions acceptActions declineActions timeoutActions tapActions endActions winActions failActions skipActions clearActions foundActions matchActions useEffect slotButtonActions options choices replies followUps lines conversation callConversation callConversations textConversations categories entries locations score tiers restock condition winCondition appearanceStates assetConditions font nameFont textFont labelFont titleFont promptFont buttonFont placeholderFont headerFont bodyFont dialogueNameFont dialogueTextFont choiceTextFont inputPromptFont inputFieldFont inputSubmitFont quickMenuFont music ambientNoise background icon asset hoverAsset pressedAsset disabledAsset artwork calc first steps draggableImageElementRegions regions sounds effects frames ui phoneContacts phoneButtons phoneWallpapers phoneHomeWidgets quickMenuCustomButtons dialogueReactiveStates quickMenuReactiveStates phoneMapTravelConditions cursor companyLogo screens slides source localizedOverrides languageVariants languages audioVariants imageVariants backgroundVariants videoVariants phases dayNight unlockConfig`.split(' '));
const textFields = new Set(`text label prompt placeholder title displayName statusText message instructions introText confirmText lockedLabel emptyText lockedText useButtonText randomizeLabel resetLabel phoneClockText caption`.split(' '));
const listContainers = new Set(`commands conditions liveConditions waitConditions showConditions disabledConditions actions onSuccess onFailure onComplete onEndActions onCloseActions options choices replies followUps lines categories entries locations tiers appearanceStates assetConditions frames`.split(' '));
const idFields: Record<string,string> = {
    variableId:'variables',compareVariableId:'variables',valueVariableId:'variables',conditionVariableId:'variables',unlockVariableId:'variables',countVariableId:'variables',currencyVariableId:'variables',watchVariableId:'variables',filterVariableId:'variables',hitsVariableId:'variables',missesVariableId:'variables',accuracyVariableId:'variables',timeLeftVariableId:'variables',pairImageId:'images',listImageId:'images',codeVariableId:'variables',resultVariableId:'variables',plateImageId:'images',pickImageId:'images',openSfxId:'audio',strainSfxId:'audio',breakSfxId:'audio',leftImageId:'images',rightImageId:'images',targetImageId:'images',decoyImageId:'images',rockImageId:'images',paperImageId:'images',scissorsImageId:'images',stagesClearedVariableId:'variables',timeLimitVariableId:'variables',mistakeLimitVariableId:'variables',difficultyVariableId:'variables',playerCharacterVarId:'variables',playerCharacterNameVarId:'variables',
    targetSceneId:'scenes',startSceneId:'scenes',fallbackSceneId:'scenes',sceneId:'scenes',nextSceneId:'scenes',
    targetScreenId:'uiScreens',screenId:'uiScreens',titleScreenId:'uiScreens',settingsScreenId:'uiScreens',saveScreenId:'uiScreens',loadScreenId:'uiScreens',pauseScreenId:'uiScreens',gameHudScreenId:'uiScreens',characterCreatorScreenId:'uiScreens',inventoryScreenId:'uiScreens',shopScreenId:'uiScreens',
    characterId:'characters',fromCharacterId:'characters',toCharacterId:'characters',commonEventId:'commonEvents',itemId:'items',collectionId:'itemCollections',statId:'stats',mapId:'maps',phoneMapId:'maps',gameId:'miniGames',miniGameId:'miniGames',chapterId:'chapters',actId:'acts',textboxThemeId:'textboxThemes',scriptId:'scripts',
    imageId:'images',videoId:'videos',audioId:'audio',sfxId:'audio',backgroundId:'backgrounds',defaultArtworkAssetId:'images',artworkAssetId:'images',thumbnailAssetId:'images',assetId:'images',entryId:'cgGallery',songId:'musicGallery',phaseId:'phases',
    targetElementId:'elements',parentId:'elements',targetCommandId:'commands',expressionId:'expressions',poseId:'poses',layerId:'layers',animationId:'animations',fontId:'fonts',
};
const arrayFields:Record<string,string>={memberIds:'characters',characterIds:'characters',filterVariableIds:'variables',itemIds:'items',entryIds:'cgGallery',sceneIds:'scenes',screenIds:'uiScreens'};
for(const key of 'hotSpots hotZoneElements onFinishActions onTimeoutActions conversations parts slotDesign additionalBackgrounds modifiers tracks keys typingBlip typewriterVoice conversation callConversation unlockCondition parameters arguments parameterValues operands operand right left expression formula media backgrounds markerImage labelImage backgroundImage dialogueBoxImage dialogueBoxBorderImage nameboxImage choiceButtonImage choiceButtonBorderImage choiceHoverImage inputBoxImage inputBoxBorderImage'.split(' '))containers.add(key);
Object.assign(idFields,{voiceAudioId:'audio',defaultVoiceId:'audio',phoneRingtoneAudioId:'audio',thunderSfxId:'audio',soundId:'audio',ringtoneId:'audio',customImageId:'images',lockedPlaceholderAssetId:'images',elementId:'elements',commandId:'commands',senderId:'characters',callerId:'characters'});
Object.assign(idFields,{controlId:'playerControls',languageScreenId:'uiScreens',visualId:'controlVisuals',particleEffectId:'particleEffects',clickSoundId:'audio'});
Object.assign(idFields,{reversedAudioId:'audio',reverseOf:'audio'});
Object.assign(idFields,{startPoseId:'poses'});
containers.add('controlOwner');
containers.add('saving'); containers.add('goingBack');
for(const key of ['playerControls','bindings','movements','watchers','follow','target','arrival','owner','pointerFeedback','trail','burst'])containers.add(key);
Object.assign(arrayFields,{commandIds:'commands',acceptedElementIds:'elements',layerOrder:'layers',hiddenLayers:'layers',targetItemIds:'items'});
const opaque = new Set(['extensions','extension','metadata','plugins','pluginRegistry','code','customCode','javascript']);
export const pathKey = (path:ReferencePath) => JSON.stringify(path);
export const targetKey = (t:ReferenceTarget) => JSON.stringify([t.category,t.owner??'',t.id]);
export function referenceValue(root:any,path:ReferencePath):any {return path.reduce((v,k)=>v?.[k],root);}
export function setReferenceValue<T>(root:T,path:ReferencePath,value:unknown,remove=false):T {
    if(!path.length)return value as T;
    const [key,...rest]=path; if(key==='__proto__'||key==='prototype'||key==='constructor')throw Error('Unsupported reference path');
    const next:any=Array.isArray(root)?[...root]:{...(root as any)};
    if(rest.length)next[key]=setReferenceValue((root as any)?.[key],rest,value,remove);
    else if(remove){if(Array.isArray(next))next.splice(Number(key),1);else delete next[key];}
    else next[key]=value;
    return next;
}
const entries=(v:any):[string|number,any][]=>Array.isArray(v)?v.map((x,i)=>[i,x]):v&&typeof v==='object'?Object.entries(v):[];
export function projectDefinitions(project:VNProject):ReferenceDefinition[] {
    const out:ReferenceDefinition[]=[];
    const add=(category:string,value:any,path:ReferencePath,owner?:string)=>{if(!value||typeof value!=='object')return;const id=String(value.id??path.at(-1));out.push({category,id,owner,path,name:String(value.name??value.label??value.title??id),value});};
    for(const root of [[], ...Object.keys(project.scenes).map(id=>['scenes',id]), ...Object.keys(project.uiScreens).map(id=>['uiScreens',id])]) { const owner:any=root.reduce((v:any,k)=>v?.[k],project); for(const field of ['bindings','movements'])for(const [i,control]of entries(owner?.playerControls?.[field]))add('playerControls',{...control,name:control.name || (control.target?.kind==='visual' ? project.controlVisuals?.[control.target.visualId]?.name : control.target?.kind==='character' ? project.characters[control.target.characterId]?.name : control.target?.kind==='element' ? project.uiScreens[control.target.screenId]?.elements[control.target.elementId]?.name : undefined) || owner.name || 'Player control'},[...root,'playerControls',field,i]); }
    for(const category of REFERENCE_COLLECTIONS)for(const [id,value] of entries((project as any)[category]))add(category,value,[category,id]);
    for(const category of ['cgGallery','musicGallery','chapters'])for(const [id,value] of entries((project as any)[category]?.entries))add(category,value,[category,'entries',id]);
    for(const root of ['dayNightCycle','dayNight'])for(const [id,value] of entries((project as any)[root]?.phases))add('phases',value,[root,'phases',id]);
    for(const [id,v] of entries(project.variables))for(const [i,band] of entries(v?.bands))add('bands',band,['variables',id,'bands',i],String(id));
    for(const [id,event] of entries(project.commonEvents))for(const [i,param] of entries(event?.parameters))add('variables',param,['commonEvents',id,'parameters',i]);
    for(const category of ['scenes','commonEvents'])for(const [id,v] of entries((project as any)[category]))for(const [i,cmd] of entries(v?.commands)){
        add('commands',cmd,[category,id,'commands',i],String(id));
        if(cmd.type==='Label'&&cmd.labelId)add('labels',{...cmd,id:cmd.labelId,name:cmd.labelId},[category,id,'commands',i],String(id));
    }
    for(const [id,v] of entries(project.uiScreens))for(const field of ['elements','hotSpots','hotZoneElements'])for(const [k,el] of entries(v?.[field]))add('elements',el,['uiScreens',id,field,k],String(id));
    for(const [id,v] of entries(project.characters))for(const category of ['expressions','poses','layers','animations'])for(const [k,item] of entries(v?.[category]))add(category,item,['characters',id,category,k],String(id));
    for(const [id,v] of entries(project.characters))for(const [layerId,layer] of entries(v?.layers))for(const [assetId,asset] of entries(layer?.assets))add('layerAssets',asset,['characters',id,'layers',layerId,'assets',assetId],`${id}/${layerId}`);
    for(const family of new Set(fontManifest.resources.map(f=>f.family)))out.push({category:'fonts',id:`builtin:${family}`,path:[],name:`${family} (included with Flourish)`,value:{fontFamily:family,builtin:true}});
    for(const [id,char] of entries(project.characters))if(char.fontFamily&&char.fontUrl)out.push({category:'fonts',id:`character-font:${id}`,path:['characters',id,'fontUrl'],name:`${char.name} font`,value:{fontFamily:char.fontFamily,fontUrl:char.fontUrl}});
    return out;
}

export function inventoryProjectReferences(project:VNProject):{definitions:ReferenceDefinition[];references:ProjectReference[]} {
    const definitions=projectDefinitions(project),references:ProjectReference[]=[];
    const byId=new Map<string,ReferenceDefinition[]>(),byFont=new Map<string,ReferenceDefinition[]>(),definitionPaths=new Set<string>();
    for(const d of definitions){const key=JSON.stringify([d.category,d.id]);if(!byId.has(key))byId.set(key,[]);byId.get(key)!.push(d);definitionPaths.add(pathKey(d.path));if(d.category==='fonts'){const family=d.value.fontFamily;if(!byFont.has(family))byFont.set(family,[]);byFont.get(family)!.push(d);}}
    const lookup=(target:ReferenceTarget)=>(byId.get(JSON.stringify([target.category,target.id]))??[]).filter(d=>!target.owner||d.owner===target.owner);
    const emit=(path:ReferencePath,value:string,category:string,encoding:ProjectReference['encoding']='id',owner?:string,token?:string)=>{
        if(!value||value==='__ALL_VARIABLES__')return;
        if(encoding==='media'){references.push({path,target:{category:'media',id:pathKey(path)},encoding,value,status:'external',label:path.map(String).join(' → ')});return;}
        const target={category,id:encoding==='custom'?value.slice(7):value,owner};
        let matches=lookup(target);
        if(!matches.length&&category==='videos')matches=[...lookup({...target,category:'backgrounds'}),...lookup({...target,category:'images'})].filter(d=>d.value?.videoUrl||d.value?.isVideo);
        if(!matches.length&&['backgrounds','images'].includes(category))matches=[...lookup({...target,category:'backgrounds'}),...lookup({...target,category:'images'})];
        if(!matches.length&&category==='backgrounds')matches=lookup({...target,category:'videos'});
        if(encoding==='font'){
            matches=byFont.get(value.split(',')[0].trim().replace(/^['"]|['"]$/g,''))??[];
            const uploaded=matches.filter(d=>!d.value.builtin);if(uploaded.length)matches=uploaded;
            if(matches.length>1&&new Set(matches.map(d=>d.value.fontUrl)).size===1)matches=matches.slice(0,1);
        }
        if(matches.length===1){target.category=matches[0].category;target.id=matches[0].id;target.owner=matches[0].owner;}
        references.push({path,target,encoding,value,token,status:matches.length===1?'resolved':matches.length>1?'ambiguous':'missing',label:path.map(String).join(' → ')});
    };
    const variableByName=new Map<string,typeof project.variables[string]>();
    for(const v of Object.values(project.variables??{}))if(!variableByName.has(v.name))variableByName.set(v.name,v);
    const text=(value:string,path:ReferencePath)=>{
        for(const m of value.matchAll(/\{([^}]+)\}/g)){
            const key=m[1].trim();const localParams=path[0]==='commonEvents'?project.commonEvents?.[String(path[1])]?.parameters??[]:[];const variable=variableByName.get(key)??project.variables?.[key]??localParams.find(p=>p.id===key||p.name===key);
            if(variable)emit(path,variable.id,'variables','token',undefined,m[0]);
            else if(!(key==='name'&&path[0]==='maps'&&path.at(-1)==='confirmText'))emit(path,key,'variables','token',undefined,m[0]);
        }
    };
    const walk=(node:any,path:ReferencePath,record=false,ancestors=new Set<object>(),characterOwner?:string,layerOwner?:string)=>{
        if(!node||typeof node!=='object'||ancestors.has(node))return;const nextAncestors=new Set(ancestors);nextAncestors.add(node);
        if(Array.isArray(node)||record){for(const [k,v] of entries(node))walk(v,[...path,k],false,nextAncestors,characterOwner,layerOwner);return;}
        for(const [key,value] of Object.entries(node)){
            if(opaque.has(key))continue;const p=[...path,key];
            const char=typeof node.characterId==='string'?node.characterId:path[0]==='characters'?String(path[1]):characterOwner;
            const layer=typeof node.layerId==='string'?node.layerId:path[0]==='characters'&&path[2]==='layers'?String(path[3]):layerOwner;
            if(typeof value==='string'){
                if(['senderId','callerId'].includes(key)&&value==='player')continue;
                if(key==='poseId'&&value==='default')continue;
                if(key==='labelId'&&node.type==='JumpToLabel'){
                    const own=String(path[1]);
                    const inScene=lookup({category:'labels',id:value,owner:own}).length?undefined:lookup({category:'labels',id:value}).find(d=>d.path[0]==='scenes');
                    emit(p,value,'labels','id',inScene?.owner??own);
                }
                if(idFields[key]){let category=idFields[key];if(node.characterSource==='player'&&['characterId','expressionId','poseId','animationId','layerId'].includes(key))continue;if(key==='assetId'&&char&&layer)category='layerAssets';else if(key==='assetId'&&(node.type==='video'||node.assetType==='video'||project.videos?.[value]))category='videos';emit(p,value,category,'id',category==='layerAssets'?`${char}/${layer}`:['expressions','poses','layers','animations'].includes(category)?char:category==='elements'?(node.screenId??(path[0]==='uiScreens'?String(path[1]):undefined)):category==='commands'?(node.commonEventId??node.sceneId??(['scenes','commonEvents'].includes(String(path[0]))?String(path[1]):undefined)):undefined);if(key==='assetId'&&category!=='layerAssets'&&!['image','video','background'].includes(node.type)&&references.at(-1)?.path===p)references.at(-1)!.allowedCategories=['images','backgrounds','videos'];}
                else if(PROJECT_REFERENCE_FIELDS.has(key)&&key.endsWith('VariableId'))emit(p,value,'variables');
                else if(PROJECT_REFERENCE_FIELDS.has(key)&&/(Image|Audio|Sound|Sfx|Collection|Screen)Id$/.test(key))emit(p,value,/ImageId$/.test(key)?'images':/CollectionId$/.test(key)?'itemCollections':/ScreenId$/.test(key)?'uiScreens':'audio');
                else if((key==='transition'||key.endsWith('Transition'))&&value.startsWith('custom:'))emit(p,value,'customTransitions','custom');
                else if((key==='family'||key==='fontFamily')&&!(path[0]==='fonts'&&path.length===2))emit(p,value,'fonts','font');
                else if(/(?:Url|URL)$/.test(key)&&/^(?:data:|blob:|file:|flourish-asset:|assets\/|https?:)/.test(value))emit(p,value,'media','media');
                else if(key==='id'&&['image','video','background','audio'].includes(node.type)&&!definitionPaths.has(pathKey(path)))emit(p,value,node.type==='image'?'images':node.type==='video'?'videos':node.type==='audio'?'audio':'backgrounds');
                if(key==='value'&&['inBand','atLeastBand','belowBand'].includes(node.operator))emit(p,value,'bands','id',node.variableId);
                else if(textFields.has(key)||key==='name'&&(path[0]==='characters'&&path.length===2||path[0]==='maps'&&path.includes('locations'))||key==='value'&&path.includes('entries')&&['scenes','commonEvents'].includes(String(path[0]))&&!node.operator)text(value,p);
            } else if(arrayFields[key]) { for(const [i,v] of entries(value))if(typeof v==='string')emit([...p,i],v,arrayFields[key],'id',['layers'].includes(arrayFields[key])?char:['commands','elements'].includes(arrayFields[key])?String(path[1]):undefined); }
            else if(key==='playerPoseIds'||key==='playerAnimationIds'||key==='playerExpressionIds'){for(const [i,v] of entries(value)){emit([...p,i],String(i),'characters','key');if(typeof v==='string')emit([...p,i],v,key==='playerPoseIds'?'poses':key==='playerExpressionIds'?'expressions':'animations','id',String(i));}}
            else if((key==='arguments'||key==='argumentVariables')&&node.type==='CallCommonEvent'){for(const [i,v] of entries(value)){emit([...p,i],String(i),'variables','key');if(key==='argumentVariables'&&typeof v==='string')emit([...p,i],v,'variables');}}
            else if(key==='variableIds'||key==='retainedVariableIds'||key==='layerVariableMap') { for(const [i,v] of entries(value)){if(typeof v==='string')emit([...p,i],v,'variables');if(path[0]==='stats'&&i!=='global')emit([...p,i],String(i),'characters','key');if(key==='layerVariableMap')emit([...p,i],String(i),'layers','key',char);} }
            else if(key==='defaultVariables'){for(const [id] of entries(value))emit([...p,id],String(id),'variables','key');}
            else if(key==='targetItemCounts'){for(const [id] of entries(value))emit([...p,id],String(id),'items','key');}
            else if(key==='layerAssets'||key==='layerConfiguration'||key==='layerOverrides'){for(const [layerId,assetId] of entries(value)){
                emit([...p,layerId],String(layerId),'layers','key',char);
                if(typeof assetId==='string')emit([...p,layerId],assetId,'layerAssets','id',char?`${char}/${layerId}`:undefined);
            }}
            else if(key==='poseArt'||key==='poseBoxes'){for(const [poseId,art] of entries(value)){emit([...p,poseId],String(poseId),'poses','key',char);walk(art,[...p,poseId],false,nextAncestors,char,layer);}}
            else if(key==='assetIds'&&char&&layer){for(const [i,v] of entries(value))if(typeof v==='string')emit([...p,i],v,'layerAssets','id',`${char}/${layer}`);}
            else if(records.has(key)||containers.has(key)||PROJECT_REFERENCE_FIELDS.has(key)||key==='variables'||key.endsWith('Font'))walk(value,p,!!value&&typeof value==='object'&&!Array.isArray(value)&&(records.has(key)||listContainers.has(key)&&!('type' in value)&&!('variableId' in value)),nextAncestors,char,layer);
        }
    };
    for(const root of REFERENCE_COLLECTIONS)walk((project as any)[root],[root],true);
    for(const root of ['ui','cgGallery','musicGallery','chapters','dayNightCycle','dayNight','buildOptions','playerSaveThumbnail','playerControls']){
        walk((project as any)[root],[root]);
        if(['cgGallery','musicGallery','chapters'].includes(root))walk((project as any)[root]?.entries,[root,'entries'],true);
    }
    if(project.startSceneId)emit(['startSceneId'],project.startSceneId,'scenes');
    const localized=(v:any,p:ReferencePath)=>{if(typeof v==='string'){text(v,p);return;}for(const [k,x] of entries(v))if(!opaque.has(String(k)))localized(x,[...p,k]);};
    localized((project as any).localization?.strings,['localization','strings']);
    for(const [language,overrides] of entries((project as any).localization?.assetOverrides))for(const [id,value] of entries(overrides)){
        const original=definitions.find(d=>['images','backgrounds','videos','audio'].includes(d.category)&&d.id===id);
        const category=original?.category??'images';
        emit(['localization','assetOverrides',language,id],String(id),category,'key');
        if(typeof value==='string')emit(['localization','assetOverrides',language,id],value,category);
    }
    const seen=new Set<string>();
    return {definitions,references:references.filter(r=>{const key=JSON.stringify([r.path,r.encoding,r.token,r.target]);if(seen.has(key))return false;seen.add(key);return true;})};
}

export function referencesTo(project:VNProject,target:ReferenceTarget):ProjectReference[]{return inventoryProjectReferences(project).references.filter(r=>r.target.category===target.category&&r.target.id===target.id&&(!target.owner||r.target.owner===target.owner));}
export function replaceProjectReferences(project:VNProject,refs:ProjectReference[],replacement:ReferenceDefinition):VNProject {
    let next=project;
    for(const ref of [...refs].sort((a,b)=>Number(a.encoding==='key')-Number(b.encoding==='key'))){
        if(ref.target.category!==replacement.category&&!ref.allowedCategories?.includes(replacement.category))throw Error('Replacement kind does not match');
        const current=referenceValue(next,ref.path);
        if(ref.encoding==='key'){
            const parent=ref.path.slice(0,-1),record=referenceValue(next,parent);
            if(Object.prototype.hasOwnProperty.call(record,replacement.id))throw Error('The replacement already has a value in this field; resolve the conflict first.');
            const changed={...record,[replacement.id]:current};delete changed[ref.path.at(-1)!];next=setReferenceValue(next,parent,changed);continue;
        }
        if(typeof current!=='string')throw Error('Reference changed during review');
        const tokenName=Object.values(next.variables??{}).find(v=>v.name===replacement.id);
        if(ref.encoding==='token'&&tokenName&&tokenName.id!==replacement.id)throw Error('Another variable uses this ID as its name. Rename that label before replacing text references.');
        const value=ref.encoding==='token'?current.split(ref.token!).join(`{${replacement.id}}`):ref.encoding==='custom'?`custom:${replacement.id}`:ref.encoding==='font'?replacement.value.fontFamily:replacement.id;
        next=setReferenceValue(next,ref.path,value);
    }
    return next;
}
