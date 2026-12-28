import { isRecord, validIdentity, validOpenOwner } from '../player-controls/runtimeIdentity';
import { validSpawnChance, validEncounterSource } from './chance';
import type { CharacterEncounterOptions, CharacterPlacementIdentity } from './contracts';
import type { ShowCharacterAction, HideCharacterAction } from '../../types/shared';

export type CharacterContentIssue = 'version' | 'identity' | 'destination' | 'position' | 'number'
    | 'transition' | 'chance' | 'interaction' | 'actions' | 'unsupported';
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const position = (v: unknown) => typeof v === 'string'
    ? ['left', 'center', 'right', 'off-left', 'off-right'].includes(v)
    : isRecord(v) && finite(v.x) && finite(v.y);
const transitions = ['fade', 'dissolve', 'slide', 'iris-in', 'wipe-right', 'instant', 'cross-fade'];
const effects = ['none', 'shake', 'bounce', 'float', 'pulse', 'glow', 'tint', 'silhouette', 'breathing', 'flicker', 'glitch', 'wobble'];
const optionalBoolean = (v: Record<string, any>, keys: string[]) => keys.every(k => v[k] === undefined || typeof v[k] === 'boolean');
type Budget = { remaining: number; ancestors: Set<object> };
const budget = (): Budget => ({ remaining: 16384, ancestors: new Set() });

export function characterEncounterIssue(value: unknown): CharacterContentIssue | undefined {
    return encounterIssue(value, 0, budget());
}
function encounterIssue(value: unknown, depth: number, limits: Budget): CharacterContentIssue | undefined {
    if (!isRecord(value)) return 'unsupported';
    if (value.version !== 1) return 'version';
    if (!optionalBoolean(value, ['keepIfShown'])) return 'unsupported';
    if (value.chance !== undefined && !validSpawnChance(value.chance)) return 'chance';
    if (value.interaction === undefined) return;
    const i = value.interaction;
    if (!isRecord(i) || i.commonEventId !== undefined || i.label !== undefined && typeof i.label !== 'string'
        || !optionalBoolean(i, ['useGlobalClickFeedback', 'alsoPlayGlobalSound'])
        || i.clickSoundId != null && !validIdentity(i.clickSoundId)
        || i.hoverCursor !== undefined && !['auto', 'hand', 'arrow', 'custom'].includes(i.hoverCursor)
        || i.highlightColor !== undefined && typeof i.highlightColor !== 'string') return 'interaction';
    if (i.hoverCursorImage != null && (!isRecord(i.hoverCursorImage)
        || !['image', 'video'].includes(i.hoverCursorImage.type) || !validIdentity(i.hoverCursorImage.id)
        || ['trimStart', 'trimEnd'].some(k => i.hoverCursorImage[k] !== undefined && (!finite(i.hoverCursorImage[k]) || i.hoverCursorImage[k] < 0)))) return 'interaction';
    if (i.area !== undefined) {
        const a = i.area;
        if (!isRecord(a) || !['bounds', 'rect', 'circle', 'poly'].includes(a.shape)) return 'interaction';
        if (a.shape !== 'bounds' && (!finite(a.x) || !finite(a.y) || !finite(a.width) || a.width <= 0
            || !finite(a.height) || a.height <= 0)) return 'interaction';
        if (a.shape === 'poly' && (!Array.isArray(a.points) || a.points.length < 6 || a.points.length > 256
            || a.points.length % 2 || !a.points.every((v: unknown) => finite(v) && v >= 0 && v <= 100))) return 'interaction';
    }
    return actionListIssue(i.actions, depth + 1, limits);
}
function actionListIssue(value: unknown, depth: number, limits: Budget): CharacterContentIssue | undefined {
    if (!Array.isArray(value) || depth > 64 || value.length > limits.remaining || limits.ancestors.has(value)) return 'actions';
    limits.remaining -= value.length;
    limits.ancestors.add(value);
    try {
        for (const action of value) {
            if (!isRecord(action) || typeof action.type !== 'string') return 'actions';
            if (action.type === 'ShowCharacter' || action.type === 'HideCharacter') {
                const issue = actionIssue(action, depth, limits); if (issue) return issue;
            } else if (action.type === 'RunActionList') {
                if (!validIdentity(action.id) || action.execution !== 'ordered-v1') return 'actions';
                const issue = actionListIssue(action.actions, depth + 1, limits); if (issue) return issue;
            }
            for (const field of ['onComplete', 'onEndActions', 'onSuccess', 'onFailure', 'onCloseActions', 'onFinishActions', 'onTimeoutActions',
                'acceptActions', 'declineActions', 'timeoutActions', 'tapActions', 'endActions', 'winActions', 'failActions', 'skipActions', 'useEffect', 'slotButtonActions']) {
                if (action[field] !== undefined) {
                    const issue = actionListIssue(action[field], depth + 1, limits); if (issue) return issue;
                }
            }
        }
    } finally { limits.ancestors.delete(value); }
}
export function characterActionIssue(value: unknown): CharacterContentIssue | undefined {
    return actionIssue(value, 0, budget());
}
function actionIssue(value: unknown, depth: number, limits: Budget): CharacterContentIssue | undefined {
    if (!isRecord(value) || !['ShowCharacter', 'HideCharacter'].includes(value.type)) return 'unsupported';
    if (value.version !== 1) return 'version';
    if (!validIdentity(value.id)) return 'identity';
    if (value.destination !== 'scene' || value.screenId !== undefined) return 'destination';
    const placement = characterPlacementIssue(value, value.type === 'ShowCharacter');
    if (placement) return placement;
    if (!optionalBoolean(value, ['waitForTransition'])) return 'unsupported';
    if (value.type === 'ShowCharacter' && value.encounter !== undefined) return encounterIssue(value.encounter, depth, limits);
    if (value.type === 'HideCharacter' && value.encounter !== undefined) return 'unsupported';
}
export function characterPlacementIssue(v: unknown, show = true): CharacterContentIssue | undefined {
    if (!isRecord(v)) return 'unsupported';
    if (v.characterSource !== undefined && !['fixed', 'player'].includes(v.characterSource)) return 'unsupported';
    if (!(v.characterSource === 'player' && v.characterId === '') && !validIdentity(v.characterId)) return 'identity';
    if (!transitions.includes(v.transition)) return 'transition';
    if (!finite(v.duration) || v.duration < 0) return 'number';
    for (const k of ['startPosition', 'endPosition']) if (v[k] !== undefined && !position(v[k])) return 'position';
    if (!show) return;
    if (!position(v.position)) return 'position';
    if (v.expressionId !== '' && !validIdentity(v.expressionId) || v.poseId !== undefined && v.poseId !== '' && !validIdentity(v.poseId)) return 'identity';
    if (!optionalBoolean(v, ['keepPosition', 'inverted', 'flipY'])) return 'unsupported';
    for (const k of ['scale', 'rotation', 'layer', 'parallaxDepth']) if (v[k] !== undefined && (!finite(v[k]) || k === 'scale' && v[k] <= 0)) return 'number';
    if (v.contentBox !== undefined) {
        const b = v.contentBox;
        if (!isRecord(b) || !['left', 'right', 'top', 'bottom'].every(k => finite(b[k]) && b[k] >= 0 && b[k] < 1)
            || b.left + b.right >= 1 || b.top + b.bottom >= 1) return 'position';
    }
    for (const field of ['layerOverrides', 'playerExpressionIds']) if (v[field] !== undefined && (!isRecord(v[field]) || !Object.entries(v[field])
        .every(([k, a]) => validIdentity(k) && (a === null || validIdentity(a))))) return 'identity';
    for (const field of ['visualEffects', 'visualEffect']) if (v[field] !== undefined) {
        const values = field === 'visualEffect' ? [v[field]] : v[field];
        if (!Array.isArray(values) || values.length > 64 || values.some(e => !isRecord(e) || !effects.includes(e.type)
            || ['speed', 'intensity', 'rimSize', 'wobbleSize'].some(k => e[k] !== undefined && (!finite(e[k]) || e[k] < 0))
            || e.color !== undefined && typeof e.color !== 'string'
            || e.colors !== undefined && (!Array.isArray(e.colors) || !e.colors.every((c: unknown) => typeof c === 'string')))) return 'unsupported';
    }
}
export const validCharacterEncounter = (v: unknown): v is CharacterEncounterOptions => !characterEncounterIssue(v);
export const validCharacterAction = (v: unknown): v is ShowCharacterAction | HideCharacterAction => !characterActionIssue(v);

export function validCharacterPlacementIdentity(value: unknown): value is CharacterPlacementIdentity {
    if (!isRecord(value) || !validIdentity(value.id) || !validIdentity(value.characterId)
        || !validOpenOwner(value.owner) || value.owner.kind !== 'scene' || !validEncounterSource(value.source)) return false;
    const location = value.sourceLocation;
    if (!isRecord(location)) return false;
    if (value.source.kind === 'command' && !['scene', 'event'].includes(location.kind)) return false;
    switch (location.kind) {
        case 'project': return true;
        case 'scene': return validIdentity(location.sceneId);
        case 'screen': return validIdentity(location.screenId);
        case 'event': return validIdentity(location.commonEventId);
        default: return false;
    }
}
