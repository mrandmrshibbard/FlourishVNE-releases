import type { VNProject } from '../../types/project';
import type { StageCharacterState } from '../../components/live-preview/types/gameState';
import type { InteractionSnapshot, RuntimeOwner, VisualDefinitionOwner } from '../player-controls/types';
import type { CharacterMap } from './runtime';
import type { CharacterShowContent } from './contracts';
import type { ChanceSnapshot, EncounterSource } from './chance';
import type { prepareCharacterShow } from './preparation';
import { validateChanceSnapshot, validEncounterSource } from './chance';
import { characterPlacementIssue, characterEncounterIssue, validCharacterPlacementIdentity } from './validation';
import { isRecord, validIdentity, validOpenOwner, openOwnerKey } from '../player-controls/runtimeIdentity';

export type CharacterContinuation = { kind: 'none' }
    | { kind: 'action'; runId: string; wait: boolean }
    | { kind: 'command'; sceneId: string; commandId: string; index: number; depth: number; wait: boolean };
export interface SavedCharacterOperation {
    id: string; owner: RuntimeOwner & { kind: 'scene' }; caller: RuntimeOwner; target: string; placementId: string;
    phase: 'loading' | 'show' | 'hide'; duration: number; elapsed: number; attemptId?: string; ghostId?: string;
    previous?: StageCharacterState;
    loading?: { content: CharacterShowContent; prepared: Extract<ReturnType<typeof prepareCharacterShow>, { ok: true }>;
        live?: Pick<StageCharacterState, 'conditions' | 'live' | 'liveTransition' | 'liveTransitionDuration' | 'liveEffects'> };
    request: { caller: RuntimeOwner; source: EncounterSource; sourceLocation: VisualDefinitionOwner; activationId: string;
        conditionsMet?: boolean; continuation: CharacterContinuation };
}
export interface CharacterSnapshot {
    version: 1; chance: ChanceSnapshot; operations: SavedCharacterOperation[]; completions: SavedCharacterOperation[]; accepted: string[];
}
const fail = (): never => { throw Object.assign(Error('This save has incomplete character encounters. Your current game and saved slot have been kept.'), { code: 'character_save_invalid' }); };
const same = (a: RuntimeOwner, b: RuntimeOwner) => openOwnerKey(a) === openOwnerKey(b);
const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
const integer = (v: unknown) => time(v) && Number.isSafeInteger(v);
function continuation(c: any) {
    if (!isRecord(c)) fail();
    if (c.kind === 'none') return;
    if (typeof c.wait !== 'boolean') fail();
    if (c.kind === 'action') { if (!validIdentity(c.runId)) fail(); }
    else if (c.kind === 'command') { if (!validIdentity(c.sceneId) || !validIdentity(c.commandId) || !integer(c.index) || !integer(c.depth) || c.depth > 128) fail(); }
    else fail();
}
function placement(p: any) {
    if (!validCharacterPlacementIdentity(p as unknown) || !['ready', 'entering', 'exiting'].includes(p.phase)
        || p.interaction !== undefined && characterEncounterIssue({ version: 1, interaction: p.interaction })) fail();
}
function sprite(c: any, rollback = false, lookOnly = false) {
    if (!isRecord(c) || !validIdentity(c.charId) || !Array.isArray(c.imageUrls) || c.imageUrls.length > 2048
        || c.imageUrls.some((url: unknown) => typeof url !== 'string') || c.videoUrls !== undefined && (!Array.isArray(c.videoUrls)
            || c.videoUrls.length > 2048 || c.videoUrls.some((url: unknown) => typeof url !== 'string'))) fail();
    if (!lookOnly && characterPlacementIssue({ ...c, characterId: c.charId, expressionId: c.expressionId ?? '', transition: 'instant', duration: 0 })) fail();
    if (c.characterPlacement !== undefined) placement(c.characterPlacement);
    if (rollback && c.characterMotion !== undefined) fail();
    if (c.characterMotion !== undefined) {
        const m = c.characterMotion;
        if (!isRecord(m) || !validIdentity(m.operationId) || !['show', 'hide'].includes(m.action) || !time(m.duration) || !time(m.elapsed)
            || m.elapsed > m.duration || characterPlacementIssue({ characterId: c.charId, transition: m.type, duration: m.duration / 1000,
                startPosition: m.from, endPosition: m.to }, false)) fail();
    }
}
export function validateCharacterSnapshot(input: unknown): asserts input is CharacterSnapshot {
    const value: any = input;
    try {
        if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.operations) || value.operations.length > 128
            || !Array.isArray(value.completions) || value.completions.length > 4096 || !Array.isArray(value.accepted) || value.accepted.length > 4096
            || value.accepted.some((key: unknown) => typeof key !== 'string' || key.length > 4096) || new Set(value.accepted).size !== value.accepted.length) fail();
        validateChanceSnapshot(value.chance);
        const ids = new Set<string>(), targets = new Set<string>(), attempts = new Set<string>();
        const receipts = [...value.chance.visits, ...value.chance.pending, ...value.chance.recent];
        for (const [list, queued] of [[value.operations, false], [value.completions, true]] as const) for (const op of list) {
            const r = op?.request;
            if (!isRecord(op) || !validIdentity(op.id) || ids.has(op.id) || !validOpenOwner(op.owner) || op.owner.kind !== 'scene'
                || !validOpenOwner(op.caller) || !validIdentity(op.target) || !validIdentity(op.placementId)
                || !['loading', 'show', 'hide'].includes(op.phase) || !time(op.duration) || !time(op.elapsed) || op.elapsed > op.duration
                || !isRecord(r) || !validIdentity(r.activationId) || !validOpenOwner(r.caller) || !same(r.caller, op.caller)
                || !validEncounterSource(r.source) || !validCharacterPlacementIdentity({ id: op.placementId, owner: op.owner,
                    characterId: op.target, source: r.source, sourceLocation: r.sourceLocation })
                || op.caller.kind === 'scene' && !same(op.caller, op.owner)) fail();
            continuation(r.continuation); ids.add(op.id);
            if (!queued) { if (targets.has(op.placementId)) fail(); targets.add(op.placementId); }
            if (op.ghostId !== undefined && op.ghostId !== '__ghost_encounter_' + op.id) fail();
            if (op.previous !== undefined) { sprite(op.previous, true); if (op.previous.charId !== op.target) fail(); }
            if (op.phase === 'loading' && !queued) {
                const l = op.loading;
                if (!isRecord(l) || characterPlacementIssue(l.content) || l.content.encounter !== undefined && characterEncounterIssue(l.content.encounter)
                    || !isRecord(l.prepared) || l.prepared.ok !== true || l.prepared.characterId !== op.target || !isRecord(l.prepared.look)
                    || !Array.isArray(l.prepared.look.videoUrls) || !isRecord(l.prepared.look.layerSelections) || !isRecord(l.prepared.look.layerVariableBindings)) fail();
                sprite({ charId: op.target, ...l.prepared.look }, false, true);
            } else if (!queued && op.loading !== undefined) fail();
            if (op.attemptId !== undefined) {
                const a = receipts.find(a => a.id === op.attemptId);
                if (!a || !a.succeeded || !same(a.owner, op.owner) || a.source.kind !== r.source.kind || a.source.id !== r.source.id
                    || a.activationId !== r.activationId || a.settled !== queued || attempts.has(a.id)) fail();
                attempts.add(a.id);
            } else if (!queued && op.loading?.content.encounter?.chance) fail();
        }
        for (const a of receipts) if (!a.settled && !attempts.has(a.id)) fail();
    } catch { fail(); }
}
export function validateCharacterWaits(interactions?: InteractionSnapshot) {
    const saved = interactions?.characters, runs = interactions?.runs ?? [];
    if (!saved) { if (runs.some(r => r.waiting?.kind === 'character')) fail(); return; }
    validateCharacterSnapshot(saved);
    const ops = [...saved.operations, ...saved.completions], used = new Set<string>();
    for (const run of runs) if (run.waiting?.kind === 'character') {
        const op = ops.find(op => op.id === run.waiting!.operationId), c = op?.request.continuation;
        const frame = run.frames.at(-1), action = frame?.actions[frame.index - 1];
        if (!op || c?.kind !== 'action' || !c.wait || c.runId !== run.id || !same(op.caller, run.owner) || used.has(op.id)
            || !action || !['ShowCharacter', 'HideCharacter'].includes(action.type) || (action as any).id !== op.request.source.id) fail();
        used.add(op.id);
    }
    for (const op of ops) if (op.request.continuation.kind === 'action' && op.request.continuation.wait && !used.has(op.id)) fail();
}
export function dropClosedVisits(interactions: any, stage: any): void {
    const saved = interactions?.characters;
    if (!isRecord(saved) || !isRecord(saved.chance)) return;
    const open = Array.isArray(interactions.surfaces) ? interactions.surfaces : [], runs = Array.isArray(interactions.runs) ? interactions.runs : [];
    const closed = (o: any) => o?.kind === 'scene' && !open.some((s: any) => s?.owner?.kind === 'scene' && s.owner.id === o.id && s.owner.visitId === o.visitId);
    const shown = Object.values(isRecord(stage?.characters) ? stage.characters : {}) as any[];
    const used = (op: any) => runs.some((r: any) => r?.waiting?.operationId === op.id)
        || shown.some(c => c?.characterMotion?.operationId === op.id || c?.characterPlacement?.id === op.placementId);
    for (const key of ['operations', 'completions'] as const) if (Array.isArray(saved[key])) saved[key] = saved[key].filter((op: any) => !op || !closed(op.owner) || used(op));
    const kept = new Set([...(Array.isArray(saved.operations) ? saved.operations : []), ...(Array.isArray(saved.completions) ? saved.completions : [])].map((op: any) => op?.attemptId));
    for (const key of ['visits', 'pending', 'recent'] as const) if (Array.isArray(saved.chance[key])) saved.chance[key] = saved.chance[key].filter((a: any) => !a || !closed(a.owner) || kept.has(a.id));
}
export function validateCharacterSave(interactions: InteractionSnapshot | undefined, state: any, project?: Partial<VNProject>) {
    try {
        validateCharacterWaits(interactions);
        const saved = interactions?.characters, characters = state?.stageState?.characters ?? {};
        if (!isRecord(characters)) fail();
        if (!saved) {
            if (Object.values(characters).some((c: any) => c?.characterPlacement !== undefined || c?.characterMotion !== undefined)) fail();
            return;
        }
        const surfaces = interactions?.surfaces ?? [], owner = (o: RuntimeOwner) => surfaces.some(s => same(s.owner, o));
        const destination = (o: RuntimeOwner) => o.kind === 'scene' && o.id === state.currentSceneId && owner(o);
        validateChanceSnapshot(saved.chance, destination);
        const ids = new Set<string>(), moving = new Set<string>();
        for (const [key, c] of Object.entries(characters) as [string, StageCharacterState][]) {
            if (!c?.characterPlacement && !c?.characterMotion) continue;
            sprite(c);
            if (key !== c.charId) fail();
            const p = c.characterPlacement, m = c.characterMotion;
            if (p) {
                if (key.startsWith('__ghost_') || p.characterId !== key || !destination(p.owner) || ids.has(p.id)
                    || project?.characters && !project.characters[key] || (p.phase === 'ready') !== !m) fail();
                ids.add(p.id);
            }
            if (m) {
                const op = saved.operations.find(op => op.id === m.operationId);
                if (!op || op.phase === 'loading' || m.elapsed !== op.elapsed || m.duration !== op.duration) fail();
                if (p) {
                    if (p.id !== op.placementId || p.phase !== (op.phase === 'show' ? 'entering' : 'exiting') || m.action !== op.phase) fail();
                    moving.add(op.id);
                } else if (key !== op.ghostId || m.action !== 'hide' || m.type !== 'fade') fail();
            }
        }
        for (const op of [...saved.operations, ...saved.completions]) {
            if (!destination(op.owner) || !owner(op.caller) || project?.characters && !project.characters[op.target]) fail();
            const c = op.request.continuation;
            if (c.kind === 'command') {
                const commands = c.depth === (state.commandStack?.length ?? 0) ? state.currentCommands ?? project?.scenes?.[state.currentSceneId]?.commands : state.commandStack?.[c.depth]?.commands;
                if (c.sceneId !== state.currentSceneId || commands?.[c.index]?.id !== c.commandId || op.request.source.id !== c.commandId) fail();
            }
        }
        for (const op of saved.operations) if (op.phase !== 'loading' && !moving.has(op.id) || op.phase === 'loading' && ids.has(op.placementId)
            || op.ghostId && !characters[op.ghostId]) fail();
    } catch { fail(); }
}
export function plainCharacterStage(characters: CharacterMap): CharacterMap {
    return Object.fromEntries(Object.entries(characters).filter(([key]) => !key.startsWith('__ghost_encounter_')).map(([key, c]) => {
        const { characterPlacement: _placement, characterMotion: _motion, ...plain } = c;
        return [key, plain as StageCharacterState];
    }));
}
export function retainedCharacterSave(saved: CharacterSnapshot | undefined, characters: CharacterMap, current: (owner: RuntimeOwner) => boolean) {
    if (!saved) return undefined;
    const copy = structuredClone(saved), dropped = copy.operations.filter(op => !current(op.owner) || !current(op.caller));
    copy.operations = copy.operations.filter(op => current(op.owner) && current(op.caller));
    copy.completions = copy.completions.filter(op => current(op.owner) && current(op.caller));
    for (const op of dropped) {
        if (op.ghostId) delete characters[op.ghostId];
        for (const [key, c] of Object.entries(characters)) if (c.characterPlacement?.id === op.placementId) {
            if (op.phase === 'show') { if (op.previous && key === op.target) characters[key] = structuredClone(op.previous); else delete characters[key]; }
            else { delete c.characterMotion; c.characterPlacement.phase = 'ready'; }
        }
        for (const a of [...copy.chance.visits, ...copy.chance.pending]) if (a.id === op.attemptId) a.settled = true;
    }
    copy.chance.recent.push(...copy.chance.pending.filter(a => a.settled));
    copy.chance.pending = copy.chance.pending.filter(a => !a.settled); copy.chance.recent = copy.chance.recent.slice(-128);
    return copy;
}
