import {UIActionType, VNUIAction} from '../../types/shared';
import type {VNProject} from '../../types/project';
import {computeBuy, computeSell} from './trade';

export type ItemOutcomeActions = {onSuccess?: VNUIAction[]; onFailure?: VNUIAction[]};
export const isCheckedItemAction = (action: VNUIAction) => [UIActionType.UseItem,UIActionType.UseSelectedItem,UIActionType.BuyItem,UIActionType.SellItem,UIActionType.BuySelectedItem,UIActionType.SellSelectedItem].includes(action.type);

export function planCheckedItemAction(action: VNUIAction, project: VNProject, vars: Record<string,string|number|boolean>, selectedItemId?: string|null): {updates:Record<string,number>;actions:VNUIAction[]} {
    const a=action as VNUIAction & ItemOutcomeActions & {itemId?:string;collectionId?:string;quantity?:number};
    const selected=[UIActionType.UseSelectedItem,UIActionType.BuySelectedItem,UIActionType.SellSelectedItem].includes(a.type);
    const id=selected?selectedItemId:a.itemId,item=id?project.items?.[id]:undefined;
    const fail=()=>({updates:{},actions:a.onFailure??[]});
    if(!item)return fail();
    if(a.type===UIActionType.UseItem || a.type===UIActionType.UseSelectedItem){
        const def=project.variables[item.countVariableId],owned=vars[item.countVariableId]??def?.defaultValue;
        if(!item.usable || def?.type!=='number' || typeof owned!=='number' || !Number.isFinite(owned) || owned<1)return fail();
        if(item.carryToUse)return {updates:{},actions:[{type:UIActionType.CarryItem,itemId:item.id},...(a.onSuccess??[])]};
        if(item.consumeOnUse!==false && owned-1<(def.min??0))return fail();
        return {updates:item.consumeOnUse===false?{}:{[item.countVariableId]:owned-1},actions:[...(item.useEffect??[]),...(a.onSuccess??[])]};
    }
    const collection=a.collectionId?project.itemCollections?.[a.collectionId]:undefined;
    if(!collection)return fail();
    const buy=a.type===UIActionType.BuyItem || a.type===UIActionType.BuySelectedItem;
    const result=(buy?computeBuy:computeSell)(item.id,collection,project,vars,a.quantity??1);
    if('blocked' in result)return fail();
    return {updates:result.updates,actions:a.onSuccess??[]};
}

export function expandCheckedItemAction(action:VNUIAction,project:VNProject,vars:Record<string,string|number|boolean>,selectedItemId?:string|null):VNUIAction[]{const result=planCheckedItemAction(action,project,vars,selectedItemId);return [...Object.entries(result.updates).map(([variableId,value])=>({type:UIActionType.SetVariable,variableId,operator:'set',value} as VNUIAction)),...result.actions];}
