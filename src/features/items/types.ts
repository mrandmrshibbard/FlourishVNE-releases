import { VNID } from '../../types';
import { UIAsset } from '../ui/types';
import { VNUIAction, VNCondition } from '../../types/shared';

export interface VNItem {
    id: VNID;
    name: string;
    description?: string;
    icon?: UIAsset | null;
    countVariableId: VNID;
    usable?: boolean;
    consumeOnUse?: boolean;
    useEffect?: VNUIAction[];
    slotButtonActions?: VNUIAction[];
    carryToUse?: boolean;
    dragTag?: string;
    price?: number;
    unique?: boolean;
    category?: string;
    order?: number;
    hideWhenEmpty?: boolean;
}

export interface VNItemCollection {
    id: VNID;
    name: string;
    description?: string;
    order?: number;
    entries: VNCollectionEntry[];
    tracksOwnedItems?: boolean;
    restock?: RestockRule;
    currencyVariableId?: VNID;
    sellMultiplier?: number;
    sellRestocksShop?: boolean;
}

export interface VNCollectionEntry {
    itemId: VNID;
    countVariableId: VNID;
    startQty?: number;
    restockTo?: number;
    restockMin?: number;
    price?: number;
    infiniteStock?: boolean;
}

export type RestockAmountMode = 'reset' | 'randomRange';
export type RestockTrigger = 'manual' | 'condition' | 'variableChange';

export interface RestockRule {
    amount: RestockAmountMode;
    trigger: RestockTrigger;
    condition?: VNCondition[];
    watchVariableId?: VNID;
}
