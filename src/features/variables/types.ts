import { VNID } from '../../types';

export type VNVariableType = 'string' | 'number' | 'boolean';
export type VNSetVariableOperator = 'set' | 'add' | 'subtract' | 'random' | 'addRandom' | 'subtractRandom';

export type VNVariableScope = 'local' | 'global' | 'persistent';

export interface VNVariableBand {
    id: VNID;
    name: string;
    min: number;
    color?: string;
    icon?: string;
}

export type VNVariableShowAs = 'number' | 'band' | 'both';

export interface VNVariableFolder {
    id: VNID;
    name: string;
}

export interface VNVariable {
    id: VNID;
    name: string;
    type: VNVariableType;
    defaultValue: string | number | boolean;
    folderId?: VNID;
    scope?: VNVariableScope;
    unlockMemory?: 'remember-on-v1';
    min?: number;
    max?: number;
    trueLabel?: string;
    falseLabel?: string;
    isInternal?: boolean;

    icon?: string;
    color?: string;
    description?: string;
    bands?: VNVariableBand[];
    showAs?: VNVariableShowAs;
}
