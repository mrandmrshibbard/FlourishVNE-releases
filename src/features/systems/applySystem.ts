import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { UIActionType } from '../../types/shared';
import { UIElementType, UIButtonElement, UIInventoryGridElement } from '../ui/types';
import { BuiltItemRef } from './systemBuilder';
import { createUIElement } from '../../utils/uiElementFactory';

const gid = (p: string) => `${p}-${Math.random().toString(36).substring(2, 9)}`;

export interface WizardItemSpec {
    itemId?: VNID;
    name: string;
    iconAssetId?: VNID | null;
    price?: number;
    usable?: boolean;
    unique?: boolean;
}

export interface SystemWizardResult {
    kind: 'shop' | 'inventory';
    screenName: string;
    backgroundColor?: string;
    columns?: number;
    hideUnowned?: boolean;
    currency?: { name: string; icon?: string; startAmount: number; variableId?: VNID };
    items: WizardItemSpec[];
    addHudButton?: boolean;
    inventoryOutput?: 'screen' | 'hud' | 'both';
}

type Dispatch = (action: any) => void;

export function systemWizardIssues(result: SystemWizardResult, project: VNProject): string[] {
    const issues:string[]=[],names=new Set<string>(),ids=new Set<string>();
    if(!result.screenName.trim())issues.push('screen-name');
    if(result.columns!==undefined && (!Number.isInteger(result.columns)||result.columns<1||result.columns>10))issues.push('columns');
    for(const spec of result.items){
        if(spec.itemId){if(!project.items?.[spec.itemId]||ids.has(spec.itemId))issues.push('existing-item');ids.add(spec.itemId);}
        else {const name=spec.name.trim().toLocaleLowerCase();if(!name||names.has(name)||Object.values(project.items??{}).some(i=>i.name.trim().toLocaleLowerCase()===name))issues.push('item-name');names.add(name);}
        if(spec.price!==undefined&&(!Number.isFinite(spec.price)||spec.price<0||!Number.isInteger(spec.price)))issues.push('price');
    }
    if(result.kind==='shop' && !result.currency?.variableId && Object.values(project.variables).some(v=>v.name.trim().toLocaleLowerCase()===result.currency?.name.trim().toLocaleLowerCase()))issues.push('currency');
    if(result.currency?.variableId && project.variables[result.currency.variableId]?.type!=='number')issues.push('currency');
    if(result.kind==='shop' && (!result.currency?.name.trim() || !Number.isFinite(result.currency.startAmount) || result.currency.startAmount<0))issues.push('currency');
    return [...new Set(issues)];
}

export function applySystemWizardResult(result: SystemWizardResult, project: VNProject, dispatch: Dispatch): { screenId: VNID } {
    if(systemWizardIssues(result,project).length) throw new Error('Review the item names, quantities and currency before generating this system.');
    const refs: BuiltItemRef[] = result.items.map(spec => {
        const it = spec.itemId ? project.items?.[spec.itemId] : undefined;
        if (it) {
            return {
                itemId: it.id, name: it.name, countVariableId: it.countVariableId,
                iconAssetId: it.icon?.id ?? null, price: spec.price,
                unique: it.unique, usable: it.usable, useEffect: it.useEffect,
            };
        }
        const itemId = gid('item');
        const countVariableId = gid('var');
        dispatch({
            type: 'ADD_ITEM',
            payload: {
                id: itemId, countVariableId, name: spec.name,
                icon: spec.iconAssetId ? { type: 'image', id: spec.iconAssetId } : null,
                price: spec.price, usable: spec.usable, unique: spec.unique, scope: 'global',
            },
        });
        return { itemId, name: spec.name, countVariableId, iconAssetId: spec.iconAssetId ?? null, price: spec.price, unique: spec.unique, usable: spec.usable };
    });

    let currencyVarId = result.currency?.variableId;
    let shopCollectionId: VNID | undefined;
    if (result.kind === 'shop' && result.currency) {
        if (!currencyVarId || !project.variables[currencyVarId]) {
            currencyVarId = gid('var');
            dispatch({ type: 'ADD_VARIABLE', payload: { id: currencyVarId, name: result.currency.name, type: 'number', defaultValue: result.currency.startAmount, scope: 'global' } });
        }
        shopCollectionId = gid('coll');
        dispatch({ type: 'ADD_ITEM_COLLECTION', payload: { id: shopCollectionId, name: result.screenName } });
        dispatch({ type: 'UPDATE_ITEM_COLLECTION', payload: { collectionId: shopCollectionId, updates: { currencyVariableId: currencyVarId, sellMultiplier: 0.5 } } });
        refs.forEach(r => {
            dispatch({ type: 'ADD_COLLECTION_ENTRY', payload: { collectionId: shopCollectionId, itemId: r.itemId, startQty: 0, scope: 'global' } });
            const spec=result.items.find(s=>s.itemId===r.itemId);
            dispatch({ type: 'UPDATE_COLLECTION_ENTRY', payload: { collectionId: shopCollectionId, itemId: r.itemId, updates: { price: spec?.price, infiniteStock: true } } });
        });
    }

    const output: 'screen' | 'hud' | 'both' = result.kind === 'shop' ? 'screen' : (result.inventoryOutput || 'screen');
    let mainScreenId: VNID = '';

    if (output === 'screen' || output === 'both') {
        const screenId = gid('screen');
        mainScreenId = screenId;
        const anyUsable = refs.some(r => r.usable);
        const grid = createUIElement(UIElementType.Inventory, project) as UIInventoryGridElement;
        grid.name = result.kind === 'shop' ? 'Shop Grid' : 'Inventory Grid';
        grid.columns = result.columns;
        grid.x=20;grid.y=20;grid.width=60;grid.height=60;grid.anchorX=0;grid.anchorY=0;
        grid.showNames=undefined;grid.showQuantity=undefined;
        if (result.backgroundColor) grid.backgroundColor = result.backgroundColor;
        if (result.kind === 'shop') {
            grid.collectionId = shopCollectionId;
            grid.slotButton = 'buy';
            grid.hideUnowned = false;
        } else {
            grid.slotButton = anyUsable ? 'use' : 'none';
            grid.hideUnowned = result.hideUnowned;
        }
        const closeBtn = createUIElement(UIElementType.Button, project) as UIButtonElement;
        closeBtn.name = 'Close'; closeBtn.text = '✕';
        closeBtn.x = 94; closeBtn.y = 6; closeBtn.width = 7; closeBtn.height = 7; closeBtn.anchorX = 0.5; closeBtn.anchorY = 0.5;
        closeBtn.action = { type: UIActionType.None };
        closeBtn.actions = [{ type: UIActionType.ReturnToGame }];

        dispatch({ type: 'ADD_UI_SCREEN', payload: { id: screenId, name: result.screenName } });
        dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: { category: 'system', showDialogue: false, pauseSceneWhileOpen: true, backdropOpacity: 0.6 } } });
        dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: grid } });
        dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: closeBtn } });
    }

    let hudScreenId = project.ui.gameHudScreenId;
    if(result.addHudButton && mainScreenId && (!hudScreenId || !project.uiScreens[hudScreenId])){
        hudScreenId=gid('screen');dispatch({type:'ADD_UI_SCREEN',payload:{id:hudScreenId,name:'Game HUD'}});
        dispatch({type:'UPDATE_UI_SCREEN',payload:{screenId:hudScreenId,updates:{passThrough:true,showDialogue:false}}});
        dispatch({type:'UPDATE_UI_CONFIG',payload:{key:'gameHudScreenId',value:hudScreenId}});
    }
    if (result.kind === 'inventory' && (output === 'hud' || output === 'both')) {
        if (!hudScreenId || !project.uiScreens[hudScreenId]) {
            hudScreenId = gid('screen');
            dispatch({ type: 'ADD_UI_SCREEN', payload: { id: hudScreenId, name: 'Game HUD' } });
            dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId: hudScreenId, updates: { passThrough: true, showDialogue: false } } });
            dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key: 'gameHudScreenId', value: hudScreenId } });
        }
        const collectionId=gid('coll');
        dispatch({type:'ADD_ITEM_COLLECTION',payload:{id:collectionId,name:result.screenName+' HUD',tracksOwnedItems:true}});
        dispatch({type:'UPDATE_ITEM_COLLECTION',payload:{collectionId,updates:{tracksOwnedItems:true}}});
        refs.forEach(r=>dispatch({type:'ADD_COLLECTION_ENTRY',payload:{collectionId,itemId:r.itemId,startQty:0,scope:'global'}}));
        const hud=createUIElement(UIElementType.Inventory,project) as UIInventoryGridElement;
        Object.assign(hud,{name:result.screenName+' HUD',collectionId,x:4,y:72,width:92,height:26,anchorX:0,anchorY:0,columns:result.columns??6,itemsPerPage:6,slotButton:'use',hideUnowned:result.hideUnowned,showNames:undefined,showQuantity:undefined});
        dispatch({type:'ADD_UI_ELEMENT',payload:{screenId:hudScreenId,element:hud}});
    }

    if (result.addHudButton && mainScreenId && hudScreenId) {
        const btn: UIButtonElement = {
            id: gid('elem'), name: `Open ${result.screenName}`, type: UIElementType.Button,
            x: 88, y: 6, width: 18, height: 7, anchorX: 0.5, anchorY: 0.5,
            text: result.screenName, font: project.ui.choiceTextFont,
            action: { type: UIActionType.None },
            actions: [{ type: UIActionType.GoToScreen, targetScreenId: mainScreenId }],
            image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null,
            backgroundColor: '#4D3273', hoverBackgroundColor: '#6B4C9A',
        };
        dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: hudScreenId, element: btn } });
    }

    return { screenId: mainScreenId || hudScreenId || '' };
}
