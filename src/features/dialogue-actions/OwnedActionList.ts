import { createContext } from 'react';
import type { VNUIAction } from '../../types/shared';

export interface OwnedDialogueList {
    actions: VNUIAction[];
    index: number;
    ordered?: boolean;
    onChange: (actions: VNUIAction[]) => void;
}
export const OwnedActionListContext = createContext<((action: VNUIAction) => OwnedDialogueList | undefined) | undefined>(undefined);
