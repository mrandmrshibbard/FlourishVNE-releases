import type {VNProject} from '../../types/project';
import type {ProjectAction,ProjectMutationAction} from '../../state/actions';
import {rootReducer} from '../../state/rootReducer';
import {sameProjectValue} from '../../utils/projectHistory';

export function prepareGeneration<T>(source:VNProject,label:string,build:(dispatch:(action:ProjectAction)=>void)=>T){
    const actions:ProjectMutationAction[]=[];
    const result=build(action=>{
        if(action.type==='APPLY_PROJECT_TRANSACTION')actions.push(...action.payload.actions);
        else actions.push(action);
    });
    const project=actions.reduce(rootReducer,source);
    const changes:{area:string;name:string;kind:'add'|'update';before?:string;after?:string}[]=[];
    const describe=(area:string,value:any,owner:VNProject):string|undefined=>{
        if(value===undefined||value===null)return undefined;
        if(area==='ui'){
            if(Array.isArray(value))return value.map(v=>v.label??v.name??owner.characters[v.characterId]?.name??v.appId??'').filter(Boolean).join(', ')||String(value.length);
            if(typeof value==='string')return owner.uiScreens[value]?.name??owner.variables[value]?.name??owner.maps?.[value]?.name??value;
            if(typeof value!=='object')return String(value);
            return undefined;
        }
        if(area==='variables'){
            const starting=value.defaultValue;
            if(typeof starting==='string'){
                if(owner.characters[starting])return owner.characters[starting].name;
                for(const character of Object.values(owner.characters))for(const layer of Object.values(character.layers))if(layer.outfitVariableId===value.id&&layer.assets[starting])return layer.assets[starting].name;
            }
            return String(starting??'');
        }
        return undefined;
    };
    for(const area of ['uiScreens','variables','items','itemCollections','characters','ui'] as const){
        const before=source[area]??{},after=project[area]??{};
        for(const [id,value] of Object.entries(after))if(!sameProjectValue((before as any)[id],value)){
            changes.push({area,name:area==='ui'?id:((value as any)?.name??id),kind:id in before?'update':'add',before:describe(area,(before as any)[id],source),after:describe(area,value,project)});
        }
    }
    const payload=Object.fromEntries(Object.entries(project).filter(([key,value])=>!sameProjectValue((source as any)[key],value)));
    const action:ProjectAction={type:'APPLY_PROJECT_TRANSACTION',payload:{label,actions:[{type:'UPDATE_PROJECT',payload}],guard:{projectId:source.id,path:[],value:source}}};
    return {source,project,result,changes,action};
}
