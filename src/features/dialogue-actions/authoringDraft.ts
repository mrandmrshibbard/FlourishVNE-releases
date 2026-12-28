import { UIActionType, type VNUIAction, type RunActionListAction } from '../../types/shared';
import { validateActionLists } from '../player-controls/model';
import { validIdentity } from '../player-controls/runtimeIdentity';

export type OwnedActionDraft = { status: 'review-order' } | { status: 'ready'; actions: VNUIAction[]; actionId: string };
export function replaceOwnedActionDraft(actions: VNUIAction[], action: VNUIAction, index: number,
    options: { convertLegacy?: boolean; orderedParent?: boolean; newId?: () => string } = {}): OwnedActionDraft {
    validateActionLists(actions);
    const group = actions.length === 1 && actions[0].type === UIActionType.RunActionList ? actions[0] as RunActionListAction : undefined;
    const contents = group?.actions ?? actions;
    if (!Number.isInteger(index) || index < 0 || index >= contents.length) throw Error('Invalid action position.');
    if (!group && !options.orderedParent && contents.length > 1 && !options.convertLegacy) return { status:'review-order' };
    const next=structuredClone(contents); next[index]=structuredClone(action);
    const result: VNUIAction[] = group ? [{...structuredClone(group),actions:next}] : options.orderedParent ? next
        : [{type:UIActionType.RunActionList,id:(options.newId??(()=>crypto.randomUUID()))(),execution:'ordered-v1',actions:next}];
    validateActionLists(result);
    return {status:'ready',actions:result,actionId:(action as any).id};
}
export function insertOwnedActionDraft(actions: VNUIAction[], action: VNUIAction, index: number,
    options: { convertLegacy?: boolean; newId?: () => string } = {}): OwnedActionDraft {
    validateActionLists(actions);
    const group = actions.length === 1 && actions[0].type === UIActionType.RunActionList ? actions[0] as RunActionListAction : undefined;
    const contents = group ? group.actions : actions;
    if (!Number.isInteger(index) || index < 0 || index > contents.length) throw Error('Invalid action position.');
    if (!group && contents.length && !options.convertLegacy) return { status: 'review-order' };
    const allocate = options.newId ?? (() => crypto.randomUUID());
    const existing = new Set<string>();
    const collect = (entries: VNUIAction[]) => { for (const entry of entries) { if ('id' in entry && typeof entry.id === 'string') existing.add(entry.id); if (entry.type === UIActionType.RunActionList) collect((entry as RunActionListAction).actions); } };
    collect(actions);
    const fresh = () => { const id = allocate(); if (!validIdentity(id) || existing.has(id)) throw Error('Action identity must be unique.'); existing.add(id); return id; };
    const actionId = fresh();
    const inserted = { ...structuredClone(action), id: actionId } as VNUIAction;
    const next = structuredClone(contents); next.splice(index, 0, inserted);
    const result: VNUIAction[] = [group ? { ...structuredClone(group), actions: next }
        : { type: UIActionType.RunActionList, id: fresh(), execution: 'ordered-v1', actions: next }];
    validateActionLists(result);
    return { status: 'ready', actions: result, actionId };
}
