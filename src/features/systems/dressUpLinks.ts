import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCondition } from '../../types/shared';
import type { ProjectMutationAction } from '../../state/actions';
import { rootReducer } from '../../state/rootReducer';
import { UIElementType, type UICustomizerElement } from '../ui/types';
import { buildVariableUsageIndex } from '../../utils/variableUsage';

export function dressUpsOffering(project: Pick<VNProject, 'uiScreens'>, characterId: VNID, layerId: VNID): Array<{ screenId: VNID; screenName: string; element: UICustomizerElement }> {
    return Object.values(project.uiScreens ?? {}).flatMap(screen => Object.values(screen.elements ?? {})
        .filter((el): el is UICustomizerElement => el.type === UIElementType.Customizer && (el as UICustomizerElement).characterId === characterId
            && ((el as UICustomizerElement).categories ?? []).some(c => c.layerId === layerId))
        .map(element => ({ screenId: screen.id, screenName: screen.name, element })));
}

export const stillPicked = (project: VNProject, variableId: VNID): boolean =>
    (buildVariableUsageIndex(project).byVariable.get(variableId) ?? []).some(u => u.kind === 'set' || u.kind === 'ask');

export function releaseLayerActions(project: VNProject, characterId: VNID, layerId: VNID, force = false): ProjectMutationAction[] {
    const variableId = project.characters[characterId]?.layers?.[layerId]?.outfitVariableId;
    if (!variableId) return [];
    if (!force && stillPicked(project, variableId)) return [];
    return [{ type: 'UPDATE_CHARACTER_LAYER', payload: { characterId, layerId, outfitVariableId: null } }];
}

function withoutRulesOn(element: UICustomizerElement, variableId: VNID): UICustomizerElement['optionMeta'] | undefined {
    const about = (list: VNCondition[] | undefined) => !!list?.length && list.every(c => c.variableId === variableId);
    let changed = false;
    const meta = Object.fromEntries(Object.entries(element.optionMeta ?? {}).flatMap(([assetId, { conditions, conditionGroups, ...rest }]) => {
        const groups = conditionGroups?.filter(g => !about(g)), own = about(conditions) ? undefined : conditions;
        if (groups?.length === conditionGroups?.length && own === conditions) return [[assetId, element.optionMeta![assetId]]];
        changed = true;
        if (!groups?.length && !own && !rest.swatchImage) return [];
        return [[assetId, { ...rest, ...(own ? { conditions: own } : {}), ...(groups?.length ? { conditionGroups: groups } : {}) }]];
    }));
    return changed ? meta : undefined;
}

export function customizerActions(project: VNProject, screenId: VNID, element: UICustomizerElement,
    change: (dispatch: (action: ProjectMutationAction) => void) => Partial<UICustomizerElement>): ProjectMutationAction[] {
    const actions: ProjectMutationAction[] = [];
    let after = project;
    const add = (action: ProjectMutationAction) => { actions.push(action); after = rootReducer(after, action); };
    const update = (updates: Partial<UICustomizerElement>) => add({ type: 'UPDATE_UI_ELEMENT', payload: { screenId, elementId: element.id, updates } } as ProjectMutationAction);
    const now = () => after.uiScreens[screenId]?.elements[element.id] as UICustomizerElement;
    update(change(add));
    for (const { layerId, variableId } of element.categories ?? []) {
        if (now().characterId === element.characterId && now().categories.some(c => c.layerId === layerId)) continue;
        if (stillPicked(after, variableId)) continue;
        const optionMeta = withoutRulesOn(now(), variableId);
        if (optionMeta) update({ optionMeta });
        releaseLayerActions(after, element.characterId, layerId).forEach(add);
    }
    return actions;
}

export function giveBackActions(project: VNProject, characterId: VNID, layerId: VNID): ProjectMutationAction[] {
    const actions = dressUpsOffering(project, characterId, layerId).reduce((all, { screenId, element }) => {
        const p = all.reduce(rootReducer, project), el = p.uiScreens[screenId].elements[element.id] as UICustomizerElement;
        return [...all, ...customizerActions(p, screenId, el, () => ({ categories: el.categories.filter(c => c.layerId !== layerId) }))];
    }, [] as ProjectMutationAction[]);
    return [...actions, ...releaseLayerActions(actions.reduce(rootReducer, project), characterId, layerId, true)];
}
