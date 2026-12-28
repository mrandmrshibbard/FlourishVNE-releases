import { VNID } from '../../../types';
import type { VNUIAction } from '../../../types/shared';
export interface QueuedUIAction { action: VNUIAction; ownerScreenId?: VNID; resumeAtCurrent?: boolean; orderedRunId?: string; screenClosing?: boolean;
    exitHold?: VNID;
    goesOn?: boolean;
    unlessMoved?: boolean; }

export interface UIActionOpts {
    advanceCommandId?: VNID;
    advanceParked?: boolean;
    exitHold?: VNID;
    goesOn?: boolean;
    orderedRunId?: string;
    screenClosing?: boolean;
    continuationActions?: QueuedUIAction[];
    fromSequence?: boolean;
    resumeAtCurrent?: boolean;
    ownerScreenId?: VNID;
    byPlayer?: boolean;
}

export function resolveCloseTarget(args: {
    explicit?: VNID;
    ownerScreenId?: VNID;
    hudStack: VNID[];
    screenStack: VNID[];
}): VNID | undefined {
    const { explicit, ownerScreenId, hudStack, screenStack } = args;
    if (explicit) return explicit;
    if (ownerScreenId && (hudStack.includes(ownerScreenId) || screenStack.includes(ownerScreenId))) {
        return ownerScreenId;
    }
    return hudStack[hudStack.length - 1] ?? screenStack[screenStack.length - 1];
}
