import type {VNProject} from '../types/project';
import {isManagedRef, resolveFieldUrl} from './assetStore';

export type UIPlaySampleKind = 'dialogue' | 'long' | 'choices' | 'input';
export function makePresentationReviewProject(source: VNProject, updated: boolean, sampleId: string): VNProject {
    const copy = (value:any):any => typeof value === 'string' && isManagedRef(value) ? resolveFieldUrl(source.id,value)
        : Array.isArray(value) ? value.map(copy) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k,v])=>[k,copy(v)])) : value;
    const project = copy(source) as VNProject;
    project.id = `${source.id}-ui-sample-${sampleId}`;
    project.renderingRules = updated ? 'authored-v1' : undefined;
    return project;
}

export interface UIPlaySampleStaging { backgroundId?: string | null; characterId?: string | null }

export function makeUIPlaySample(source: VNProject, kind: UIPlaySampleKind, text: string, speakerId: string | null, sampleId: string, staging?: UIPlaySampleStaging): VNProject {
    const project = makePresentationReviewProject(source, true, sampleId);
    const line:any = {id:'sample-line',type:'Dialogue',characterId:speakerId,text};
    const commands:any[] = kind === 'choices' ? [{id:'sample-choice',type:'Choice',layout:(project.ui as any).choiceLayout,options:[1,2,3,4,5].map(n=>({id:`option-${n}`,text:`${n}. ${text}`,actions:[]}))},line]
        : kind === 'input' ? [{id:'sample-input',type:'TextInput',prompt:text,variableId:'ui-sample-answer',placeholder:''},line]
        : [line,{...line,id:'sample-line-2'},{id:'sample-hold',type:'Wait',duration:86400}];
    const stage:any[] = [];
    if (staging?.backgroundId && project.backgrounds?.[staging.backgroundId]) stage.push({id:'sample-bg',type:'SetBackground',backgroundId:staging.backgroundId,transition:'instant',duration:0});
    const character = staging?.characterId ? project.characters?.[staging.characterId] : undefined;
    const expressionId = character ? Object.keys(character.expressions || {})[0] : undefined;
    if (character && expressionId) stage.push({id:'sample-character',type:'ShowCharacter',characterId:character.id,expressionId,position:'center',transition:'instant',duration:0});
    commands.unshift(...stage);
    project.variables['ui-sample-answer']={id:'ui-sample-answer',name:'Sample answer',type:'string',defaultValue:''} as any;
    project.scenes={'ui-sample':{id:'ui-sample',name:'UI sample',inTransition:'instant',commands} as any};
    project.startSceneId='ui-sample';
    Object.values(project.commonEvents || {}).forEach(event => {
        if (event.trigger !== 'called') event.enabled = false;
    });
    return project;
}
