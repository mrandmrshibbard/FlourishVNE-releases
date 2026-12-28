import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNCharacterLayer } from '../character/types';
import {unusedSystemVariableName} from './systemNames';
import { startingPick } from './dressUpParts';

type Dispatch = (action: any) => void;

export const outfitVarName = (charName: string, layerName: string): string => `${charName} — ${layerName}`;

export function findOrCreateOutfitVar(
    project: VNProject,
    dispatch: Dispatch,
    charName: string,
    layer: VNCharacterLayer,
    scope?: 'global',
): VNID {
    const name = outfitVarName(charName, layer.name);
    if (layer.outfitVariableId && project.variables[layer.outfitVariableId]?.type === 'string') return layer.outfitVariableId;
    const owner = Object.values(project.characters).find(ch => ch.layers[layer.id] === layer)
        ?? Object.values(project.characters).find(ch => ch.name === charName && ch.layers[layer.id]);
    const claimed = new Set(Object.values(project.characters).flatMap(ch => Object.values(ch.layers).filter(l => l !== layer).map(l => l.outfitVariableId).filter(Boolean)));
    const candidates = Object.values(project.variables || {}).filter(v => v.type === 'string' && v.name === name && !claimed.has(v.id));
    const bind = (id: VNID) => { if(owner) dispatch({type:'UPDATE_CHARACTER_LAYER',payload:{characterId:owner.id,layerId:layer.id,outfitVariableId:id}}); return id; };
    if (candidates.length === 1) return bind(candidates[0].id);
    const variableId: VNID = `cust-${Math.random().toString(36).substring(2, 9)}`;
    dispatch({ type: 'ADD_VARIABLE', payload: { id: variableId, name:unusedSystemVariableName(project,name), type: 'string', defaultValue: startingPick(owner, layer), ...(scope ? { scope } : {}) } });
    return bind(variableId);
}
