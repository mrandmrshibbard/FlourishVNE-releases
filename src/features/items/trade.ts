import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNItemCollection } from './types';
import { clampNumberToBounds } from '../../utils/variableUtils';

type Vars = Record<VNID, string | number | boolean>;
export type TradeResult = { updates: Record<VNID, number> } | { blocked: 'funds' | 'stock' | 'owned' | 'invalid' | 'capacity' | 'unique' };

const num = (v: unknown) => Number(v ?? 0);
const clampVar = (project: VNProject, varId: VNID, value: number) => {
    const v = project.variables[varId];
    return clampNumberToBounds(value, v?.min, v?.max);
};

export const tradePrice = (item: { price?: number } | undefined, entry: { price?: number } | undefined): number =>
    Math.max(0, Math.floor(entry?.price ?? item?.price ?? 0));

export const computeBuy = (itemId: VNID, collection: VNItemCollection, project: VNProject, vars: Vars, quantity = 1): TradeResult => {
    return checkedTrade('buy', itemId, collection, project, vars, quantity);
};

export const computeSell = (itemId: VNID, collection: VNItemCollection, project: VNProject, vars: Vars, quantity = 1): TradeResult => {
    return checkedTrade('sell', itemId, collection, project, vars, quantity);
};

export function tradeQuote(kind: 'buy' | 'sell', item: {price?: number} | undefined, entry: {price?: number} | undefined, collection: VNItemCollection, quantity = 1): number {
    const unit = tradePrice(item, entry);
    return (kind === 'sell' ? Math.floor(unit * (collection.sellMultiplier ?? .5)) : unit) * quantity;
}

function checkedTrade(kind: 'buy' | 'sell', itemId: VNID, collection: VNItemCollection, project: VNProject, vars: Vars, quantity: number): TradeResult {
    const item = project.items?.[itemId], entry = collection.entries.find(e=>e.itemId===itemId);
    if (!item || !Number.isSafeInteger(quantity) || quantity < 1 || collection.tracksOwnedItems || (kind==='buy' && !entry)) return {blocked:'invalid'};
    const ownedId=item.countVariableId, moneyId=collection.currencyVariableId;
    const stockId=entry && !entry.infiniteStock && (kind==='buy' || collection.sellRestocksShop) ? entry.countVariableId : undefined;
    const ids=[ownedId,...(moneyId?[moneyId]:[]),...(stockId?[stockId]:[])];
    if(new Set(ids).size!==ids.length) return {blocked:'invalid'};
    const values:Record<string,number>={};
    for(const id of ids){const def=project.variables[id],value=vars[id]??def?.defaultValue;
        if(!def || def.type!=='number' || typeof value!=='number' || !Number.isFinite(value) || (def.min!==undefined&&!Number.isFinite(def.min)) || (def.max!==undefined&&!Number.isFinite(def.max)) || (def.min!==undefined&&def.max!==undefined&&def.min>def.max))return {blocked:'invalid'};
        values[id]=value;
    }
    const price=tradeQuote(kind,item,entry,collection,quantity);
    if(!Number.isSafeInteger(price)||price<0)return {blocked:'invalid'};
    if(kind==='buy'){
        if(item.unique && (values[ownedId]>0 || quantity!==1))return {blocked:'unique'};
        if(moneyId && values[moneyId]<price)return {blocked:'funds'};
        if(stockId && values[stockId]<quantity)return {blocked:'stock'};
    } else if(values[ownedId]<quantity)return {blocked:'owned'};
    const updates:Record<string,number>={[ownedId]:values[ownedId]+(kind==='buy'?quantity:-quantity)};
    if(moneyId)updates[moneyId]=values[moneyId]+(kind==='buy'?-price:price);
    if(stockId)updates[stockId]=values[stockId]+(kind==='buy'?-quantity:quantity);
    for(const [id,value] of Object.entries(updates)){
        const def=project.variables[id];
        if(!Number.isFinite(value) || value<(def.min??0) || (def.max!==undefined&&value>def.max))return {blocked:'capacity'};
    }
    return {updates};
}
