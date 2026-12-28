import { UIActionType, type VNUIAction } from '../../types/shared';
import { PROJECT_REFERENCE_FIELDS } from '../../utils/projectReferenceFields';

export type ActionPath = (string | number)[];
export interface ActionSite { action: VNUIAction; path: ActionPath; ordered: boolean; closing: boolean; }
export const ACTION_LIST_FIELDS = new Set('actions arriveActions onSuccess onFailure onComplete onEndActions onCloseActions acceptActions declineActions timeoutActions tapActions endActions winActions failActions skipActions useEffect slotButtonActions onFinishActions onTimeoutActions clickActions catchActions'.split(' '));
const singles = new Set(['action','onClick','callAction']);
const records = new Set('scenes commonEvents uiScreens items itemCollections maps miniGames elements hotSpots hotZoneElements phoneContacts phoneMapLocations quickMenuButtonOverrides optionMeta characters animations'.split(' '));
const extra = new Set('playerControls bindings movements watchers arrival regions stages tiers prompts targets controlOwner phoneButtons quickMenuCustomButtons conversations'.split(' '));
const opaque = new Set('extension extensions metadata plugins pluginRegistry code customCode javascript localization'.split(' '));

export function visitActionSites(content: unknown, visit: (site: ActionSite) => void, basePath: ActionPath = []): void {
    const walk = (node: any, path: ActionPath, slot: boolean, ordered: boolean, closing: boolean, ancestors: Set<object>, depth: number, record = false) => {
        if (!node || typeof node !== 'object' || ancestors.has(node) || depth > 80) return;
        const next = new Set(ancestors); next.add(node);
        if (Array.isArray(node)) { node.forEach((v,i) => walk(v,[...path,i],slot,ordered,closing,next,depth+1)); return; }
        if (record && typeof node.type !== 'string') { for (const [key,value] of Object.entries(node)) walk(value,[...path,key],slot,ordered,closing,next,depth+1); return; }
        if (slot && typeof node.type === 'string') visit({ action: node, path, ordered, closing });
        for (const [key,value] of Object.entries(node)) {
            if (opaque.has(key)) continue;
            const isList = ACTION_LIST_FIELDS.has(key), isSingle = singles.has(key);
            if (!isList && !isSingle && !records.has(key) && !extra.has(key) && !PROJECT_REFERENCE_FIELDS.has(key)) continue;
            const ownedOrder = key === 'catchActions' || key === 'clickActions' && path.at(-2) === 'animations' || key === 'actions' && (slot && node.type === UIActionType.RunActionList
                || path.at(-1) === 'interaction' && path.at(-2) === 'encounter'
                || path.at(-2) === 'bindings' || path.at(-2) === 'watchers' || node.trigger === 'arrival' && (node.type === 'ShowHotSpot' || path.includes('hotSpots')));
            walk(value,[...path,key],isList||isSingle,ownedOrder,closing||key==='onCloseActions',next,depth+1,records.has(key));
        }
    };
    walk(content,basePath,false,false,false,new Set(),0);
}

export const actionSites = (content: unknown) => { const sites: ActionSite[]=[]; visitActionSites(content, s=>sites.push(s)); return sites; };
