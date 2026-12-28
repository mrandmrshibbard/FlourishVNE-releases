import { VNProject } from '../types/project';
import { VNID } from '../types';
import { UIElementType } from '../features/ui/types';
import {inventoryProjectReferences} from './projectReferences';

export interface SystemScreenLink {
    screenId: VNID;
    screenName: string;
    elementId: VNID;
    elementName?: string;
}

type Target =
    | { kind: 'playerInventory' }
    | { kind: 'collection'; id: VNID }
    | { kind: 'stat'; id: VNID };

export function findSystemScreenLinks(project: VNProject, target: Target): SystemScreenLink[] {
    const links: SystemScreenLink[] = [];
    const statVarIds = target.kind === 'stat'
        ? new Set(Object.values(project.stats?.[target.id]?.variableIds || {}))
        : null;
    const references = inventoryProjectReferences(project).references;
    const referencedElements = new Set(references.filter(r => r.path[0] === 'uiScreens' && r.path[2] === 'elements' && (
        target.kind === 'stat' ? r.target.category === 'variables' && statVarIds?.has(r.target.id)
        : target.kind === 'collection' ? r.target.category === 'itemCollections' && r.target.id === target.id
        : false
    )).map(r => JSON.stringify([r.path[1],r.path[3]])));

    for (const screen of Object.values(project.uiScreens || {})) {
        for (const element of Object.values((screen as any).elements || {}) as any[]) {
            let match = false;
            if (target.kind === 'playerInventory') {
                match = element.type === UIElementType.Inventory && (!element.collectionId || !!project.itemCollections?.[element.collectionId]?.tracksOwnedItems);
            } else if (target.kind === 'collection') {
                match = element.type === UIElementType.Inventory
                    && (element.collectionId === target.id || element.sellToCollectionId === target.id);
            } else {
                match = (element.type === UIElementType.Meter || element.type === UIElementType.SettingsSlider)
                    && !!element.variableId && !!statVarIds?.has(element.variableId);
            }
            if (match || referencedElements.has(JSON.stringify([screen.id,element.id]))) {
                links.push({ screenId: (screen as any).id, screenName: (screen as any).name || 'Screen', elementId: element.id, elementName:element.name });
            }
        }
    }
    return links;
}
