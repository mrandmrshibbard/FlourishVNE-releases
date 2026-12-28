
import { VNID } from './index';
import type { VNCommand } from '../features/scene/types';


export type CommonEventTrigger = 'called' | 'parallel' | 'auto';


export interface CommonEventParameter {
    id: VNID;
    name: string;
    type: 'string' | 'number' | 'boolean';
    defaultValue: string | number | boolean;
    description?: string;
}


export interface VNCommonEvent {
    id: VNID;
    name: string;
    description?: string;
    trigger: CommonEventTrigger;
    enabled: boolean;
    commands: VNCommand[];
    parameters: CommonEventParameter[];
    conditionVariableId?: VNID | null;
    createdAt: string;
    updatedAt: string;
}


const generateId = (): string => Math.random().toString(36).substring(2, 9);

export function createDefaultCommonEvent(name: string): VNCommonEvent {
    const now = new Date().toISOString();
    return {
        id: `ce-${generateId()}`,
        name,
        description: '',
        trigger: 'called',
        enabled: true,
        commands: [],
        parameters: [],
        conditionVariableId: null,
        createdAt: now,
        updatedAt: now,
    };
}

export function createCommonEventParameter(name: string, type: 'string' | 'number' | 'boolean' = 'string'): CommonEventParameter {
    return {
        id: `cep-${generateId()}`,
        name,
        type,
        defaultValue: type === 'number' ? 0 : type === 'boolean' ? false : '',
        description: '',
    };
}
