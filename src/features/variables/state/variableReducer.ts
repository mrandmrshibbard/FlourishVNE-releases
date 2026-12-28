import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { CommandType, ChoiceCommand } from '../../scene/types';
import { UIActionType } from '../../../types/shared';
import { VNVariable, VNVariableType, VNVariableFolder } from '../types';
import { variableTypeDefault, variableOwners,statVariableOwner } from '../../../utils/referenceChange';

const generateId = () => Math.random().toString(36).substring(2, 9);

export type VariableAction =
    | { type: 'ADD_VARIABLE'; payload: { name: string; type: VNVariableType; defaultValue: string | number | boolean; id?: VNID; folderId?: VNID; scope?: VNVariable['scope']; min?: number; max?: number; isInternal?: boolean; unlockMemory?: 'remember-on-v1'; icon?: string } }
    | { type: 'UPDATE_VARIABLE'; payload: { variableId: VNID; updates: Partial<VNVariable> } }
    | { type: 'DELETE_VARIABLE'; payload: { variableId: VNID } }
    | { type: 'ADD_VARIABLE_FOLDER'; payload: { name: string; id?: VNID } }
    | { type: 'RENAME_VARIABLE_FOLDER'; payload: { folderId: VNID; name: string } }
    | { type: 'DELETE_VARIABLE_FOLDER'; payload: { folderId: VNID } };

export const variableReducer = (state: VNProject, action: VariableAction): VNProject => {
  switch (action.type) {
    case 'ADD_VARIABLE_FOLDER': {
      const id = action.payload.id || `vfolder-${generateId()}`;
      const folder: VNVariableFolder = { id, name: action.payload.name };
      return { ...state, variableFolders: { ...(state.variableFolders || {}), [id]: folder } };
    }

    case 'RENAME_VARIABLE_FOLDER': {
      const { folderId, name } = action.payload;
      const existing = state.variableFolders?.[folderId];
      if (!existing) return state;
      return { ...state, variableFolders: { ...state.variableFolders, [folderId]: { ...existing, name } } };
    }

    case 'DELETE_VARIABLE_FOLDER': {
      const { folderId } = action.payload;
      if (!state.variableFolders?.[folderId]) return state;
      const next = { ...state.variableFolders };
      delete next[folderId];
      const variables = { ...state.variables };
      for (const id in variables) {
        if (variables[id].folderId === folderId) variables[id] = { ...variables[id], folderId: undefined };
      }
      return { ...state, variableFolders: next, variables };
    }

    case 'ADD_VARIABLE': {
      const newId = action.payload.id || `var-${generateId()}`;
      if(state.variables[newId])throw Error('A variable already uses this ID. Choose a new variable instead of overwriting it.');
      if(!action.payload.name.trim()||Object.values(state.variables).some(v=>v.name.toLowerCase()===action.payload.name.toLowerCase()))throw Error('Choose a nonempty variable name that is not already in use.');
      const p=action.payload;
      const newVar: VNVariable = { id: newId, name: p.name, type: p.type, defaultValue: p.defaultValue,
        ...(p.folderId ? {folderId:p.folderId} : {}),
        ...(['local','global','persistent'].includes(p.scope??'') ? {scope:p.scope} : {}),
        ...(typeof p.isInternal==='boolean'?{isInternal:p.isInternal}:{}),
        ...(p.type==='boolean'&&p.unlockMemory==='remember-on-v1'?{unlockMemory:p.unlockMemory}:{}),
        ...(p.type==='number'&&Number.isFinite(p.min)?{min:p.min}:{}),
        ...(p.type==='number'&&Number.isFinite(p.max)?{max:p.max}:{}),
        ...(typeof p.icon==='string'&&p.icon.trim()?{icon:p.icon}:{}),
      };
      return {
        ...state,
        variables: { ...state.variables, [newId]: newVar }
      };
    }

    case 'UPDATE_VARIABLE': {
        const { variableId } = action.payload;
        const existing=state.variables[variableId];if(!existing)return state;
        let updates={...action.payload.updates};
        if(statVariableOwner(state,variableId)&&['min','max','defaultValue'].some(k=>Object.prototype.hasOwnProperty.call(updates,k)&&!Object.is((updates as any)[k],(existing as any)[k])))throw Error('Edit this stat’s bounds and starting value in Systems so its metadata and backing variables stay together.');
        if(updates.name!==undefined&&updates.name!==existing.name){
            if(!updates.name.trim()||Object.values(state.variables).some(v=>v.id!==variableId&&v.name.toLowerCase()===updates.name!.toLowerCase()))throw Error('Choose a nonempty variable name that is not already in use.');
        }
        if(variableOwners(state,variableId).length&&((updates.type&&updates.type!==existing.type)||(updates.name!==undefined&&updates.name!==existing.name)))throw Error('This variable is owned by Systems. Change its name or type through its owning system.');
        if(updates.type&&updates.type!==existing.type){
            updates.defaultValue=variableTypeDefault(Object.prototype.hasOwnProperty.call(updates,'defaultValue')?updates.defaultValue:existing.defaultValue,updates.type);
        }
        return {
            ...state,
            variables: { ...state.variables, [variableId]: { ...state.variables[variableId], ...updates } }
        };
    }

    case 'DELETE_VARIABLE': {
      const {variableId}=action.payload;
      if(!state.variables[variableId])return state;
      const variables={...state.variables};delete variables[variableId];
      return {...state,variables};
    }
    default:
        return state;
  }
};
