import { validVisualTarget } from './movementTargets';
import { validateCharacterSnapshot } from '../character-actions/persistence';
import { validateActionDialogueSnapshot } from '../dialogue-actions/controller';
import type { VNUIAction } from '../../types/shared';
import { UIActionType } from '../../types/shared';
import type { InteractionSnapshot, RuntimeOwner, VisualTarget, ControlKey } from './types';

export const targetKey = (target: VisualTarget): string => {
    switch (target.kind) {
        case 'character': return JSON.stringify(['character', target.characterSource ?? 'fixed', target.characterSource === 'player' ? null : target.characterId]);
        case 'command': return JSON.stringify(['command', target.commonEventId ? 'event' : 'scene', target.commonEventId ?? target.sceneId ?? '', target.commandId]);
        case 'element': return JSON.stringify(['element', target.screenId, target.elementId]);
        case 'visual': return JSON.stringify(['visual', target.visualId]);
    }
};
export const ownerKey = (owner: RuntimeOwner): string => JSON.stringify([owner.kind, owner.id, owner.visitId, ...(owner.phase ? [owner.phase] : [])]);
export const ownerSlot = (owner: Pick<RuntimeOwner, 'kind' | 'id' | 'phase'>): string => JSON.stringify([owner.kind, owner.id, ...(owner.phase ? [owner.phase] : [])]);
export const positionKey = (owner: RuntimeOwner, target: VisualTarget, instance: string): string => ownerKey(owner) + ':' + targetKey(target) + ':' + instance;
export function keyMatches(binding: ControlKey, event: Pick<KeyboardEvent, 'key' | 'code'>): boolean {
    return binding.mode === 'code' ? binding.value === event.code : binding.value.toLowerCase() === event.key.toLowerCase();
}
export function keyPress(key: ControlKey): { key: string; code: string } {
    if (key.mode === 'key') return { key: key.value, code: '' };
    return { key: key.value === 'Space' ? ' ' : key.value.startsWith('Key') ? key.value.slice(3).toLowerCase() : key.value.replace(/^(Digit|Numpad(?=\d$))/, ''), code: key.value };
}
export function orderedActions(actions: VNUIAction[], id: string = crypto.randomUUID()): VNUIAction[] {
    if (actions.length === 1 && actions[0].type === UIActionType.RunActionList) return actions;
    return [{ type: UIActionType.RunActionList, id, execution: 'ordered-v1', actions }];
}
export function listActions(actions: VNUIAction[]): VNUIAction[] {
    return actions.length === 1 && actions[0].type === UIActionType.RunActionList
        ? ((actions[0] as any).actions ?? []) : actions;
}
export function movementDelta(x: number, y: number, speed: number, seconds: number) {
    if (![x, y, speed, seconds].every(Number.isFinite) || speed < 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    const distance = speed * Math.max(0, Math.min(seconds, .05));
    return length ? { x: x / length * distance, y: y / length * distance } : { x: 0, y: 0 };
}
const record = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512 && !['__proto__', 'constructor', 'prototype'].includes(v);
const safeKey = (v: string) => !['__proto__', 'constructor', 'prototype'].includes(v);
const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e9;
const mediaNumbers = (v: Record<string, any>) => ['trimStart', 'trimEnd', 'elapsedMs'].every(k => v[k] === undefined || finite(v[k]) && v[k] >= 0)
    && (v.trimEnd === undefined || v.trimEnd === 0 || v.trimEnd > (v.trimStart ?? 0))
    && (v.muted === undefined || typeof v.muted === 'boolean')
    && (v.layer === undefined || finite(v.layer)) && (v.loop === undefined || typeof v.loop === 'boolean')
    && (v.objectFit === undefined || ['cover', 'contain', 'fill'].includes(v.objectFit));
export function validControlVisual(v: unknown): boolean {
    return record(v) && id(v.id) && typeof v.name === 'string' && !!v.name.trim() && ['picture', 'movie'].includes(v.kind)
        && record(v.owner) && (v.owner.kind === 'project' || v.owner.kind === 'scene' && id(v.owner.sceneId)
            || v.owner.kind === 'screen' && id(v.owner.screenId) || v.owner.kind === 'event' && id(v.owner.commonEventId))
        && ['x', 'y', 'width', 'height'].every(k => finite(v[k])) && v.width > 0 && v.height > 0
        && ['anchorX', 'anchorY', 'opacity'].every(k => v[k] === undefined || finite(v[k]) && v[k] >= 0 && v[k] <= 1)
        && (v.imageId === undefined || id(v.imageId)) && (v.videoId === undefined || id(v.videoId)) && mediaNumbers(v);
}
export function validRuntimeOwner(v: unknown): v is RuntimeOwner {
    return record(v) && ['scene', 'screen'].includes(v.kind) && id(v.id) && id(v.visitId)
        && (v.phase === undefined || v.kind === 'screen' && v.phase === 'closing');
}
export function validateInteractionSnapshot(value: unknown): asserts value is InteractionSnapshot {
    const fail = () => { throw Error('This save has invalid player controls. Your current game was kept.'); };
    if (!record(value) || value.version !== 1 || !Array.isArray(value.runs) || !Array.isArray(value.visuals)
        || !record(value.positions) || !record(value.arrivals)) return fail();
    if (value.runs.length > 128 || value.visuals.length > 4096 || Object.keys(value.positions).length > 4096 || Object.keys(value.arrivals).length > 16384) return fail();
    if (value.dialogues !== undefined) validateActionDialogueSnapshot(value.dialogues);
    if (value.characters !== undefined) validateCharacterSnapshot(value.characters);
    const visits = new Map<string, string>();
    const owner = (v: unknown): v is RuntimeOwner => {
        if (!validRuntimeOwner(v)) return false;
        const key = ownerSlot(v);
        if (visits.has(key) && visits.get(key) !== v.visitId) return false;
        visits.set(key, v.visitId); return true;
    };
    const runs = new Set<string>();
    const actionBudget = { remaining: 16384 };
    for (const run of value.runs) {
        if (!record(run) || !id(run.id) || runs.has(run.id) || !id(run.listId) || !owner(run.owner)
            || !Array.isArray(run.frames) || run.frames.length > 64) return fail();
        runs.add(run.id);
        if (run.resumeAtCurrent !== undefined && typeof run.resumeAtCurrent !== 'boolean') return fail();
        if (run.owner.phase === 'closing' ? run.closingSceneId !== null && !id(run.closingSceneId) : run.closingSceneId !== undefined) return fail();
        for (const frame of run.frames) {
            if (!record(frame) || !Array.isArray(frame.actions) || frame.actions.length > 4096
                || !Number.isInteger(frame.index) || frame.index < 0 || frame.index > frame.actions.length) return fail();
            validateActionLists(frame.actions, 0, actionBudget);
        }
        if (run.waiting !== undefined && (!record(run.waiting) || !['transition', 'event', 'confirmation', 'dialogue', 'character'].includes(run.waiting.kind)
            || run.waiting.remainingMs !== undefined && (!finite(run.waiting.remainingMs) || run.waiting.remainingMs < 0)
            || run.waiting.operationId !== undefined && !id(run.waiting.operationId))) return fail();
        if (run.waiting?.kind === 'dialogue' && (!id(run.waiting.requestId) || run.owner.phase
            || run.waiting.operationId !== undefined || run.waiting.remainingMs !== undefined)) return fail();
        if (run.waiting?.kind !== 'dialogue' && run.waiting?.requestId !== undefined) return fail();
        if (run.waiting?.kind === 'character' && (!id(run.waiting.operationId) || run.waiting.remainingMs !== undefined || run.owner.phase)) return fail();
        if (run.waiting?.kind === 'confirmation') {
            const frame = run.frames.at(-1), action = frame?.actions?.[frame.index - 1];
            if (!action || ![UIActionType.StartNewGame, UIActionType.QuitToTitle, UIActionType.DeleteSave].includes(action.type)) return fail();
        }
    }
    const visuals = new Set<string>(), instances = new Set<string>(), surfaces = new Set<string>();
    if (value.surfaces !== undefined) {
        if (!Array.isArray(value.surfaces) || value.surfaces.length > 4096) return fail();
        for (const surface of value.surfaces) {
            if (!record(surface) || !owner(surface.owner)) return fail();
            const key = ownerKey(surface.owner);
            if (surfaces.has(key)) return fail(); surfaces.add(key);
            const bg = surface.background;
            if (surface.owner.phase && bg !== undefined) return fail();
            if (bg !== undefined && (!record(bg) || !mediaNumbers(bg) || !id(bg.operationId) || bg.backgroundId !== undefined && !id(bg.backgroundId) || bg.videoId !== undefined && !id(bg.videoId)
                || bg.color !== undefined && typeof bg.color !== 'string' || bg.durationMs !== undefined && (!finite(bg.durationMs) || bg.durationMs < 0)
                || bg.replaceLayers !== undefined && typeof bg.replaceLayers !== 'boolean')) return fail();
        }
    }
    for (const v of value.visuals) {
        if (!record(v) || !id(v.visualId) || !id(v.instanceId) || !owner(v.owner) || v.owner.phase || !finite(v.x) || !finite(v.y)
            || typeof v.visible !== 'boolean' || v.elapsedMs !== undefined && (!finite(v.elapsedMs) || v.elapsedMs < 0)
            || v.opacity !== undefined && (!finite(v.opacity) || v.opacity < 0 || v.opacity > 1)) return fail();
        if (v.ended !== undefined && typeof v.ended !== 'boolean') return fail();
        if (v.onEndActions !== undefined) validateActionLists(v.onEndActions);
        const key = ownerKey(v.owner) + ':' + v.visualId;
        if (v.definition !== undefined && (!validControlVisual(v.definition) || v.definition.id !== v.visualId)) return fail();
        const instance = ownerKey(v.owner) + ':' + v.instanceId;
        if (visuals.has(key) || instances.has(instance)) return fail(); visuals.add(key); instances.add(instance);
    }
    for (const [key, p] of Object.entries(value.positions)) if (!safeKey(key) || !record(p) || !finite(p.x) || !finite(p.y) || !owner(p.owner) || p.owner.phase
        || p.target !== undefined && !validVisualTarget(p.target) || p.instance !== undefined && !id(p.instance)
        || p.placement !== undefined && (typeof p.placement !== 'string' || p.placement.length > 8192)
        || p.base !== undefined && (!record(p.base) || !finite(p.base.x) || !finite(p.base.y))
        || p.flip !== undefined && typeof p.flip !== 'boolean') return fail();
    for (const [key, a] of Object.entries(value.arrivals)) if (!safeKey(key) || !record(a) || typeof a.inside !== 'boolean' || typeof a.fired !== 'boolean' || a.pending !== undefined && typeof a.pending !== 'boolean' || a.hotspotId !== undefined && !id(a.hotspotId) || a.target !== undefined && !validVisualTarget(a.target) || !owner(a.owner) || a.owner.phase) return fail();
    if (value.mediaOperations !== undefined) {
        if (!Array.isArray(value.mediaOperations) || value.mediaOperations.length > 128) return fail();
        const targets = new Set<string>(), operationIds = new Set<string>();
        for (const op of value.mediaOperations) {
            if (!record(op) || !id(op.id) || operationIds.has(op.id) || !owner(op.owner) || op.owner.phase
                || op.resetCamera !== undefined && typeof op.resetCamera !== 'boolean'
                || !['background', 'picture'].includes(op.target) || !['loading', 'transition'].includes(op.phase)
                || !finite(op.durationMs) || op.durationMs < 0 || op.durationMs > 60000
                || !finite(op.remainingMs) || op.remainingMs < 0 || op.remainingMs > op.durationMs) return fail();
            if (op.target === 'picture' ? !id(op.visualId) || op.background !== undefined : op.visualId !== undefined || op.visual !== undefined) return fail();
            const key = ownerKey(op.owner) + ':' + op.target + ':' + (op.visualId ?? '');
            if (targets.has(key)) return fail(); targets.add(key); operationIds.add(op.id);
            if (op.visual && (!owner(op.visual.owner) || op.visual.visualId !== op.visualId || ownerKey(op.visual.owner) !== ownerKey(op.owner))) return fail();
            if (op.background && op.background.operationId !== op.id) return fail();
            validateInteractionSnapshot({ version: 1, runs: [], visuals: op.visual ? [op.visual] : [], positions: {}, arrivals: {},
                surfaces: op.background ? [{ owner: op.owner, background: op.background }] : [] });
        }
    }
}
export function validateActionLists(actions: unknown, depth = 0, budget = { remaining: 16384 }): void {
    if (!Array.isArray(actions) || depth > 64 || actions.length > budget.remaining) throw Error('This save has an invalid action list.');
    budget.remaining -= actions.length;
    for (const action of actions) {
        if (!record(action) || typeof action.type !== 'string') throw Error('This save has an invalid action.');
        if (action.type === UIActionType.RunActionList) {
            if (!id(action.id) || action.execution !== 'ordered-v1') throw Error('This save has an invalid action list.');
            validateActionLists(action.actions, depth + 1, budget);
        }
    }
}
