import type { VNProject } from '../types/project';
import type { VNVariable } from '../features/variables/types';
import type { VNCondition } from '../types/shared';
import { combineConditions } from './conditionLogic';
import { compareBand, isBandOperator } from '../features/variables/bands';

export type RuntimeValue = string | number | boolean;
export type RuntimeValues = Record<string, RuntimeValue | undefined>;
export const usesConsistentRules = (_project?: Pick<VNProject, 'runtimeRules'>) => true;
export function boundControlEquals(project: VNProject, id: string, current: unknown, authored: unknown): boolean {
    const def = project.variables[id];
    if (!def) return current === authored;
    const left = typedValue(current, def.type), right = typedValue(authored, def.type);
    return left !== undefined && right !== undefined && left === right;
}

export function typedValue(value: unknown, type: string): RuntimeValue | undefined {
    if (type === 'number') {
        if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
        const n = Number(value);
        return Number.isFinite(n) ? n : undefined;
    }
    if (type === 'boolean') {
        if (value === true || value === 1) return true;
        if (value === false || value === 0) return false;
        if (typeof value === 'string') {
            if (['true', '1'].includes(value.trim().toLowerCase())) return true;
            if (['false', '0'].includes(value.trim().toLowerCase())) return false;
        }
        return undefined;
    }
    return typeof value === 'string' ? value : undefined;
}

export function fieldValue(value: unknown, type: string): RuntimeValue | undefined {
    if (type === 'boolean' && (value === undefined || value === null || typeof value === 'string' && !value.trim())) return true;
    return typedValue(value, type);
}
export const startingValue = (type: string | undefined): RuntimeValue => type === 'boolean' ? true : type === 'number' ? 0 : '';

export function normalizeVariableWrite(def: VNVariable, value: unknown): RuntimeValue | undefined {
    const typed = typedValue(value, def.type);
    if (typeof typed !== 'number') return typed;
    if ((def.min !== undefined && !Number.isFinite(def.min)) || (def.max !== undefined && !Number.isFinite(def.max))
        || (def.min !== undefined && def.max !== undefined && def.min > def.max)) return undefined;
    return Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, typed));
}

export function normalizeRuntimeValues(project: VNProject, values: RuntimeValues, previous: RuntimeValues = {}): RuntimeValues {
    
    const next = { ...values };
    for (const [id, value] of Object.entries(values)) {
        const def = project.variables[id];
        if (!def) continue;
        const normalized = normalizeVariableWrite(def, value);
        if (normalized !== undefined) next[id] = normalized;
        else if (previous[id] !== undefined) next[id] = previous[id];
        else delete next[id];
    }
    return next;
}

export function evaluateTypedConditions(conditions: VNCondition[] | undefined, values: RuntimeValues,
    definitions: Record<string, VNVariable>): boolean {
    return combineConditions(conditions, c => {
        if (c.group) return evaluateTypedConditions(c.group, values, definitions);
        const def = definitions[c.variableId];
        if (!def) return false;
        const raw = values[c.variableId] !== undefined ? values[c.variableId] : def?.defaultValue;
        const type = def?.type ?? typeof raw;
        const left = typedValue(raw, type);
        if (left === undefined) return false;
        if (isBandOperator(c.operator)) return type === 'number' && compareBand(def, left, String(c.value), c.operator);
        if (c.operator === 'is true' || c.operator === 'is false') return type === 'boolean' && left === (c.operator === 'is true');
        const other = c.compareVariableId !== undefined ? definitions[c.compareVariableId] : undefined;
        if (c.compareVariableId !== undefined && !other) return false;
        if (other && other.type !== type) return false;
        const right = c.compareVariableId !== undefined
            ? typedValue(values[c.compareVariableId] !== undefined ? values[c.compareVariableId] : other?.defaultValue, type)
            : fieldValue(c.value, type);
        if (right === undefined) return false;
        switch (c.operator) {
            case '==': return typeof left === 'string' ? left.toLowerCase() === String(right).toLowerCase() : left === right;
            case '!=': return typeof left === 'string' ? left.toLowerCase() !== String(right).toLowerCase() : left !== right;
            case '>': return typeof left === 'number' && left > (right as number);
            case '<': return typeof left === 'number' && left < (right as number);
            case '>=': return typeof left === 'number' && left >= (right as number);
            case '<=': return typeof left === 'number' && left <= (right as number);
            case 'contains': return typeof left === 'string' && left.toLowerCase().includes(String(right).toLowerCase());
            case 'startsWith': return typeof left === 'string' && left.toLowerCase().startsWith(String(right).toLowerCase());
            default: return false;
        }
    });
}

export function resolveAllowedScene(project: Pick<VNProject, 'scenes'>, target: string,
    evaluate: (conditions: VNCondition[] | undefined) => boolean): string | null {
    const visited = new Set<string>(), ids = Object.keys(project.scenes);
    let id: string | undefined = target;
    while (id && !visited.has(id)) {
        visited.add(id);
        const scene = project.scenes[id];
        if (!scene) return null;
        if (evaluate(scene.conditions)) return id;
        id = scene.fallbackSceneId || ids[ids.indexOf(id) + 1];
    }
    return null;
}
