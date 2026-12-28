import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNVariable } from '../../variables/types';
import { UIAsset } from '../../ui/types';
import { VNStat } from '../types';

const generateId = () => Math.random().toString(36).substring(2, 9);

export interface AddStatPayload {
    id?: VNID;
    name: string;
    description?: string;
    icon?: UIAsset | null;
    min?: number;
    max?: number;
    defaultValue?: number;
    color?: string;
    appliesTo?: 'global' | 'characters';
    characterIds?: VNID[];
    order?: number;
}

export type StatAction =
    | { type: 'SET_STAT_SCOPE'; payload: {statId:VNID; appliesTo:'global'|'characters'} }
    | { type: 'ADD_STAT'; payload: AddStatPayload }
    | { type: 'UPDATE_STAT'; payload: { statId: VNID; updates: Partial<VNStat> } }
    | { type: 'DELETE_STAT'; payload: { statId: VNID; deleteVariables?: boolean } }
    | { type: 'SET_STAT_CHARACTERS'; payload: { statId: VNID; characterIds: VNID[] } };

export const statVarName = (statName: string, characterName?: string): string =>
    characterName ? `${characterName} — ${statName}` : statName;

const makeStatVar = (id: VNID, name: string, stat: Pick<VNStat, 'min' | 'max' | 'defaultValue'>): VNVariable => ({
    id,
    name,
    type: 'number',
    defaultValue: stat.defaultValue,
    scope: 'global',
    min: stat.min,
    max: stat.max,
});

function validateStatRange(stat:Pick<VNStat,'min'|'max'|'defaultValue'>){
    if(![stat.min,stat.max,stat.defaultValue].every(Number.isFinite)||stat.min>stat.max||stat.defaultValue<stat.min||stat.defaultValue>stat.max)throw Error('Choose a minimum no greater than the maximum, and a starting value inside that range.');
}
export const statReducer = (state: VNProject, action: StatAction): VNProject => {
    switch (action.type) {
        case 'SET_STAT_SCOPE': {
            const {statId,appliesTo}=action.payload,stat=state.stats?.[statId];
            if(!stat||stat.appliesTo===appliesTo)return state;
            const retained={...stat.retainedVariableIds,...stat.variableIds},active:Record<string,VNID>={};
            const variables={...state.variables};
            const targets=appliesTo==='global'?['global']:(stat.characterIds??[]).filter(id=>state.characters[id]);
            for(const target of targets){
                const id=retained[target]??`var-${generateId()}`;
                if(!variables[id])variables[id]=makeStatVar(id,statVarName(stat.name,target==='global'?undefined:state.characters[target]?.name),stat);
                active[target]=id;delete retained[target];
            }
            return {...state,variables,stats:{...state.stats,[statId]:{...stat,appliesTo,variableIds:active,retainedVariableIds:retained}}};
        }
        case 'ADD_STAT': {
            const p = action.payload;
            const statId = p.id || `stat-${generateId()}`;
            const stats = state.stats || {};
            const min = p.min ?? 0;
            const max = p.max ?? 100;
            const defaultValue = p.defaultValue ?? min;
            validateStatRange({min,max,defaultValue});
            const appliesTo = p.appliesTo || 'global';
            const characterIds = appliesTo === 'characters' ? (p.characterIds || []) : undefined;

            let variables = state.variables;
            const variableIds: Record<string, VNID> = {};
            const targets: (VNID | 'global')[] = appliesTo === 'characters' ? (characterIds || []) : ['global'];
            for (const target of targets) {
                const charName = target === 'global' ? undefined : state.characters[target]?.name;
                if (target !== 'global' && !charName) continue;
                const varId = `var-${generateId()}`;
                variables = { ...variables, [varId]: makeStatVar(varId, statVarName(p.name, charName), { min, max, defaultValue }) };
                variableIds[target] = varId;
            }

            const newStat: VNStat = {
                id: statId,
                name: p.name,
                description: p.description,
                icon: p.icon ?? null,
                min, max, defaultValue,
                color: p.color,
                appliesTo,
                characterIds,
                variableIds,
                order: p.order ?? Object.keys(stats).length,
            };

            return { ...state, variables, stats: { ...stats, [statId]: newStat } };
        }

        case 'UPDATE_STAT': {
            const { statId, updates } = action.payload;
            const stats = state.stats || {};
            const existing = stats[statId];
            if (!existing) return state;
            const merged: VNStat = { ...existing, ...updates };
            if(['min','max','defaultValue'].some(k=>Object.prototype.hasOwnProperty.call(updates,k)))validateStatRange(merged);

            let variables = state.variables;
            const rangeChanged = updates.min !== undefined || updates.max !== undefined || updates.defaultValue !== undefined;
            if (updates.name || rangeChanged) {
                const next = { ...variables };
                for (const [target, varId] of Object.entries({...existing.retainedVariableIds,...existing.variableIds})) {
                    const v = next[varId];
                    if (!v) continue;
                    const charName = target === 'global' ? undefined : state.characters[target]?.name;
                    next[varId] = {
                        ...v,
                        name: updates.name ? statVarName(merged.name, charName) : v.name,
                        min: merged.min,
                        max: merged.max,
                        defaultValue: rangeChanged ? merged.defaultValue : v.defaultValue,
                    };
                }
                variables = next;
            }

            return { ...state, variables, stats: { ...stats, [statId]: merged } };
        }

        case 'DELETE_STAT': {
            const { statId, deleteVariables } = action.payload;
            const stats = state.stats || {};
            const existing = stats[statId];
            if (!existing) return state;
            const { [statId]: _removed, ...remainingStats } = stats;

            let variables = state.variables;
            if (deleteVariables) {
                const next = { ...variables };
                for (const varId of Object.values({...existing.retainedVariableIds,...existing.variableIds})) delete next[varId];
                variables = next;
            }

            return { ...state, variables, stats: remainingStats };
        }

        case 'SET_STAT_CHARACTERS': {
            const { statId, characterIds } = action.payload;
            const stats = state.stats || {};
            const existing = stats[statId];
            if (!existing || existing.appliesTo !== 'characters') return state;

            const prev = new Set(existing.characterIds || []);
            const next = new Set(characterIds);
            let variables = { ...state.variables };
            const variableIds: Record<string, VNID> = { ...existing.variableIds };
            const retainedVariableIds={...existing.retainedVariableIds};

            for (const charId of prev) {
                if (!next.has(charId)) {
                    const varId = variableIds[charId];
                    if (varId) retainedVariableIds[charId]=varId;
                    delete variableIds[charId];
                }
            }
            for (const charId of next) {
                if (!prev.has(charId)) {
                    const charName = state.characters[charId]?.name;
                    if (!charName) continue;
                    const varId = retainedVariableIds[charId]??`var-${generateId()}`;
                    if(!variables[varId])variables[varId] = makeStatVar(varId, statVarName(existing.name, charName), existing);
                    delete retainedVariableIds[charId];
                    variableIds[charId] = varId;
                }
            }

            return {
                ...state,
                variables,
                stats: { ...stats, [statId]: { ...existing, characterIds: [...next], variableIds, retainedVariableIds } },
            };
        }

        default:
            return state;
    }
};
