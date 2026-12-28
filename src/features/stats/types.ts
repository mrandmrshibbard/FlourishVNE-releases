import { VNID } from '../../types';
import { UIAsset } from '../ui/types';

export interface VNStat {
    retainedVariableIds?: Record<string,VNID>;
    id: VNID;
    name: string;
    description?: string;
    icon?: UIAsset | null;
    min: number;
    max: number;
    defaultValue: number;
    color?: string;
    appliesTo: 'global' | 'characters';
    characterIds?: VNID[];
    variableIds: Record<VNID | 'global', VNID>;
    order?: number;
}
