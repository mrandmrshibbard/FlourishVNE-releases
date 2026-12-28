import type { VNProject } from '../../types/project';
import type { StageCharacterState } from '../../components/live-preview/types/gameState';
import type { RuntimeOwner, VisualDefinitionOwner } from '../player-controls/types';
import type { CharacterShowContent, CharacterHideContent, CharacterPlacement } from './contracts';
import type { EncounterSource } from './chance';
import { EncounterChanceLedger } from './chance';
import { acceptCharacterChance, preflightCharacterShow, resolveCharacterTarget } from './preparation';
import { boxFieldsForStage, mixedZFieldsForStage } from './media';
import { openOwnerKey } from '../player-controls/runtimeIdentity';
import { characterPlacementIssue } from './validation';
import type { CharacterSnapshot, CharacterContinuation, SavedCharacterOperation } from './persistence';
import { validateCharacterSnapshot } from './persistence';

export type CharacterMap = Record<string, StageCharacterState>;
export interface CharacterMotion {
    operationId: string; type: CharacterShowContent['transition']; action: 'show' | 'hide';
    duration: number; elapsed: number;
    from?: CharacterShowContent['position']; to?: CharacterShowContent['position'];
}
export interface RuntimeCharacterPlacement extends CharacterPlacement { phase: 'entering' | 'ready' | 'exiting' }
export interface CharacterRuntimeHost {
    context(): { project: VNProject; variables: Record<string, string | number | boolean>; scene?: RuntimeOwner; characters: CharacterMap };
    current(owner: RuntimeOwner): boolean;
    active?(owner: RuntimeOwner, caller: RuntimeOwner): boolean;
    change(owner: RuntimeOwner, patch: (characters: CharacterMap) => CharacterMap): void;
    prepare(url: string, video: boolean, signal: AbortSignal): Promise<void>;
    resolve(url: string): string;
    changed(): void;
    report(reason: 'scene' | 'content' | 'media' | 'art'): void;
    cancelTween(characterId: string): void;
    bind?(continuation: CharacterContinuation, operationId: string): Pick<Request, 'alive' | 'complete'>;
}
export interface Request {
    caller: RuntimeOwner; source: EncounterSource; sourceLocation: VisualDefinitionOwner;
    activationId: string; conditionsMet?: boolean; alive?: () => boolean;
    complete?: () => void;
    continuation?: CharacterContinuation;
}
interface Operation extends Omit<SavedCharacterOperation, 'request'> {
    id: string; owner: RuntimeOwner & { kind: 'scene' }; caller: RuntimeOwner;
    target: string; placementId: string; phase: 'loading' | 'show' | 'hide';
    duration: number; elapsed: number; abort: AbortController; request: Request;
    previous?: StageCharacterState; attemptId?: string; ghostId?: string;
}
const same = (a: RuntimeOwner, b: RuntimeOwner) => openOwnerKey(a) === openOwnerKey(b);

const REMEMBERED_CLICKS = 100;
export class CharacterRuntime {
    readonly chance: EncounterChanceLedger;
    private operations = new Map<string, Operation>();
    private completions = new Map<string, Operation>();
    private accepted = new Set<string>();
    private epoch = 0;
    constructor(public host: CharacterRuntimeHost, random = Math.random) { this.chance = new EncounterChanceLedger(random); }
    private current(op: Operation) {
        const scene = this.host.context().scene;
        return !!scene && same(scene, op.owner) && this.host.current(op.owner)
            && this.host.current(op.caller) && (!op.request.alive || op.request.alive());
    }
    has(id: string) { return this.operations.has(id); }
    get active() { return this.operations.size > 0 || this.completions.size > 0; }
    private accept(request: Request) {
        const key = `${openOwnerKey(request.caller)}:${request.activationId}`;
        if (this.accepted.has(key)) return false;
        this.accepted.add(key);
        while (this.accepted.size > REMEMBERED_CLICKS) this.accepted.delete(this.accepted.values().next().value!);
        return true;
    }
    show(content: CharacterShowContent, request: Request, live?: Pick<StageCharacterState, 'conditions' | 'live' | 'liveTransition' | 'liveTransitionDuration' | 'liveEffects'>): string | undefined {
        const ctx = this.host.context();
        const preflight = preflightCharacterShow({ ...ctx, content, caller: request.caller, conditionsMet: request.conditionsMet !== false, shown: ctx.characters });
        if (preflight.ready === false) {
            if (!['conditions', 'already-shown'].includes(preflight.reason)) this.host.report(preflight.reason === 'scene' || preflight.reason === 'caller' ? 'scene' : preflight.reason === 'art' ? 'art' : 'content');
            return;
        }
        if (!this.host.current(request.caller) || !this.host.current(preflight.owner) || !this.accept(request)) return;
        const decision = acceptCharacterChance(this.chance, preflight.owner, request.source, request.activationId, content.encounter?.chance);
        if (decision.status === 'miss' || decision.status === 'consumed') return;
        this.cancelTarget(preflight.characterId);
        if (this.operations.size >= 128) { if (decision.attemptId) this.chance.settle(decision.attemptId); this.host.report('content'); return; }
        const op: Operation = { id: crypto.randomUUID(), placementId: crypto.randomUUID(), owner: preflight.owner,
            caller: { ...request.caller }, target: preflight.characterId, phase: 'loading', duration: content.transition === 'instant' ? 0 : (content.duration ?? 0) * 1000,
            elapsed: 0, abort: new AbortController(), request, attemptId: decision.attemptId };
        this.operations.set(op.id, op); this.host.changed();
        op.loading = { prepared: structuredClone(preflight.prepared), content: structuredClone(content), ...(live ? { live: structuredClone(live) } : {}) };
        this.load(op);
        return op.id;
    }
    private load(op: Operation) {
        const { prepared, content: savedContent, live: savedLive } = structuredClone(op.loading!);
        const request = op.request;
        const look = prepared.look;
        look.imageUrls = look.imageUrls.map(url => this.host.resolve(url));
        look.videoUrls = look.videoUrls.map(url => this.host.resolve(url));
        const media: Array<readonly [string, boolean]> = [...[...new Set(look.imageUrls)].map(url => [url, false] as const),
            ...[...new Set(look.videoUrls)].map(url => [url, true] as const)];
        void Promise.resolve().then(() => Promise.all(media.map(([url, video]) => this.host.prepare(url, video, op.abort.signal)))).then(() => {
            if (this.operations.get(op.id) !== op) return;
            if (!this.current(op)) { this.finish(op, false); return; }
            this.host.cancelTween(op.target);
            op.phase = 'show';
            delete op.loading;
            op.previous = this.host.context().characters[op.target];
            if (op.previous && op.duration && savedContent.transition === 'cross-fade') op.ghostId = `__ghost_encounter_${op.id}`;
            this.host.change(op.owner, characters => {
                const previous = op.previous;
                const position = savedContent.keepPosition && previous ? previous.position : savedContent.endPosition ?? savedContent.position;
                const placement: RuntimeCharacterPlacement = { id: op.placementId, owner: { ...op.owner }, characterId: op.target,
                    source: { ...request.source }, sourceLocation: { ...request.sourceLocation }, phase: op.duration ? 'entering' : 'ready',
                    ...(savedContent.encounter?.interaction ? { interaction: savedContent.encounter.interaction } : {}) };
                const entry: StageCharacterState = { charId: op.target, position, layer: savedContent.layer, parallaxDepth: savedContent.parallaxDepth,
                    imageUrls: look.imageUrls, videoUrls: look.videoUrls, videoTrims: look.videoTrims, isVideo: look.hasVideo, videoLoop: look.videoLoop,
                    ...boxFieldsForStage(look.imageBoxes, look.videoBoxes), ...mixedZFieldsForStage(look),
                    layerVariableBindings: look.layerVariableBindings, layerSelections: look.layerSelections, ...(look.poseId ? { poseId: look.poseId } : {}),
                    expressionId: prepared.expressionId, scale: savedContent.scale ?? 1, inverted: savedContent.inverted ?? false,
                    rotation: savedContent.rotation ?? 0, flipY: savedContent.flipY ?? false,
                    visualEffects: (savedContent.visualEffects ?? (savedContent.visualEffect ? [savedContent.visualEffect] : [])).filter(fx => fx.type !== 'none'),
                    controlOwner: { kind: 'scene', id: op.owner.id }, controlInstanceId: savedContent.keepPosition && previous?.controlInstanceId || op.placementId,
                    ...(savedContent.contentBox ? { controlContentBox: savedContent.contentBox } : {}),
                    ...(request.source.kind === 'command' ? { sourceCommandId: request.source.id } : {}), ...savedLive,
                    transition: null, characterPlacement: placement,
                    ...(op.duration ? { characterMotion: { operationId: op.id, type: savedContent.transition, action: 'show', duration: op.duration, elapsed: 0,
                        from: savedContent.startPosition ?? 'off-left', to: position } as CharacterMotion } : {}) };
                const next = { ...characters, [op.target]: entry };
                if (previous && op.ghostId) {
                    next[op.ghostId] = { ...previous, charId: op.ghostId, characterPlacement: undefined, transition: null,
                        characterMotion: { operationId: op.id, type: 'fade', action: 'hide', duration: op.duration, elapsed: 0 } };
                }
                return next;
            });
            if (!op.duration) this.finish(op, true);
            else this.host.changed();
        }).catch(() => {
            if (this.operations.get(op.id) !== op) return;
            if (this.current(op)) this.host.report('media');
            this.finish(op, true);
        });
    }
    hide(content: CharacterHideContent, request: Request): string | undefined {
        const ctx = this.host.context(), target = resolveCharacterTarget(ctx.project, content, ctx.variables);
        if (!ctx.scene || ctx.scene.kind !== 'scene' || !this.host.current(ctx.scene) || !this.host.current(request.caller) || request.conditionsMet === false) return;
        if (characterPlacementIssue(content, false) || !target) { this.host.report('content'); return; }
        if (!this.accept(request)) return;
        this.cancelTarget(target.characterId);
        const previous = this.host.context().characters[target.characterId];
        if (!previous) return;
        const op: Operation = { id: crypto.randomUUID(), placementId: previous.characterPlacement?.id ?? crypto.randomUUID(),
            owner: { ...ctx.scene, kind: 'scene' }, caller: { ...request.caller }, target: target.characterId, phase: 'hide', elapsed: 0,
            duration: content.transition === 'instant' ? 0 : (content.duration ?? 0) * 1000, abort: new AbortController(), request, previous };
        this.operations.set(op.id, op); this.host.cancelTween(op.target);
        this.host.change(op.owner, chars => {
            const cur = chars[op.target]; if (!cur) return chars;
            return { ...chars, [op.target]: { ...cur, transition: null,
                characterPlacement: { ...(cur.characterPlacement ?? { id: op.placementId, owner: op.owner, characterId: op.target, source: request.source, sourceLocation: request.sourceLocation }), phase: 'exiting' },
                characterMotion: { operationId: op.id, type: content.transition, action: 'hide', duration: op.duration, elapsed: 0,
                    from: content.startPosition ?? cur.position, to: content.endPosition ?? 'off-right' } } };
        });
        if (!op.duration) queueMicrotask(() => { if (this.operations.has(op.id)) this.finish(op, true); });
        this.host.changed(); return op.id;
    }
    beforeSwap(from: string, to: string) {
        if (from === to) return;
        this.cancelTarget(to);
        for (const op of [...this.operations.values()]) if (op.target === from && op.phase === 'loading') this.finish(op, false);
    }
    cancelTarget(characterId: string) {
        for (const op of [...this.operations.values()]) {
            const chars = this.host.context().characters;
            const currentTarget = Object.keys(chars).find(key => chars[key].characterPlacement?.id === op.placementId);
            if ((currentTarget ?? op.target) === characterId) this.finish(op, false, true);
        }
    }
    private finish(op: Operation, complete: boolean, preservePlacement = false) {
        if (this.operations.get(op.id) !== op) return;
        this.operations.delete(op.id);
        op.abort.abort(); if (op.attemptId) this.chance.settle(op.attemptId);
        this.host.change(op.owner, chars => {
            const next = { ...chars };
            if (op.ghostId) delete next[op.ghostId];
            const key = Object.keys(next).find(key => next[key].characterPlacement?.id === op.placementId);
            if (key) {
                const cur = next[key];
                if (complete && op.phase === 'hide') delete next[key];
                else if (!complete && op.phase === 'show' && !preservePlacement) {
                    if (op.previous && key === op.target) next[key] = op.previous; else delete next[key];
                } else {
                    const { characterMotion: _motion, ...rest } = cur;
                    next[key] = { ...rest, characterPlacement: { ...cur.characterPlacement!, phase: 'ready' } };
                }
            }
            return next;
        });
        if (op.request.complete && this.current(op)) {
            this.completions.set(op.id, op);
            const epoch = this.epoch;
            queueMicrotask(() => { if (epoch === this.epoch) this.settleCompletions(); });
        }
        this.host.changed();
    }
    private settleCompletions() {
        for (const op of [...this.completions.values()]) {
            if (!this.current(op)) { this.completions.delete(op.id); this.host.changed(); continue; }
            if (this.host.active && !this.host.active(op.owner, op.caller)) continue;
            this.completions.delete(op.id); op.request.complete?.(); this.host.changed();
        }
    }
    tick(elapsedMs: number, active: (owner: RuntimeOwner, caller: RuntimeOwner) => boolean) {
        this.reconcile();
        this.settleCompletions();
        const delta = Math.max(0, Math.min(100, Number.isFinite(elapsedMs) ? elapsedMs : 0));
        for (const op of [...this.operations.values()]) {
            if (op.phase === 'loading' || !active(op.owner, op.caller)) continue;
            op.elapsed = Math.min(op.duration, op.elapsed + delta);
            if (op.elapsed >= op.duration) { this.finish(op, true); continue; }
            this.host.change(op.owner, chars => Object.fromEntries(Object.entries(chars).map(([key, value]) => [key,
                value.characterMotion?.operationId === op.id ? { ...value, characterMotion: { ...value.characterMotion, elapsed: op.elapsed } } : value])));
        }
    }
    reconcile() {
        for (const op of [...this.operations.values()]) if (!this.current(op)) this.finish(op, false);
        const ctx = this.host.context();
        this.chance.retain(owner => !!ctx.scene && same(owner, ctx.scene));
        if (ctx.scene && Object.values(ctx.characters).some(c => c.characterPlacement && !same(c.characterPlacement.owner, ctx.scene!))) {
            this.host.change(ctx.scene, chars => Object.fromEntries(Object.entries(chars).filter(([, c]) => !c.charId.startsWith('__ghost_encounter_')).map(([key, c]) => {
                if (!c.characterPlacement || same(c.characterPlacement.owner, ctx.scene!)) return [key, c];
                const { characterPlacement: _placement, characterMotion: _motion, ...plain } = c; return [key, plain];
            })));
        }
    }
    snapshot(): CharacterSnapshot | undefined {
        const chance = this.chance.snapshot();
        if (!this.active && !chance.visits.length && !chance.pending.length && !chance.recent.length
            && !Object.values(this.host.context().characters).some(c => c.characterPlacement)) return;
        const save = (op: Operation): SavedCharacterOperation => {
            const { abort: _abort, request, ...data } = op;
            const { alive: _alive, complete: _complete, ...fields } = request;
            return structuredClone({ ...data, request: { ...fields, continuation: request.continuation ?? { kind: 'none' } } });
        };
        return { version: 1, chance, operations: [...this.operations.values()].map(save),
            completions: [...this.completions.values()].map(save), accepted: [...this.accepted] };
    }
    restore(saved: CharacterSnapshot | undefined) {
        if (saved) validateCharacterSnapshot(saved);
        this.clear(); if (!saved) return;
        this.chance.restore(saved.chance); this.accepted = new Set(saved.accepted.slice(-REMEMBERED_CLICKS));
        const restore = (op: SavedCharacterOperation): Operation => {
            const copy = structuredClone(op);
            return { ...copy, abort: new AbortController(), request: { ...copy.request,
                ...this.host.bind?.(copy.request.continuation, copy.id) } };
        };
        saved.operations.forEach(op => this.operations.set(op.id, restore(op)));
        saved.completions.forEach(op => this.completions.set(op.id, restore(op)));
        const epoch = this.epoch;
        queueMicrotask(() => { if (epoch !== this.epoch) return;
            for (const op of this.operations.values()) if (op.phase === 'loading') this.load(op);
            this.host.changed();
        });
    }
    waitsForCommand(state: { currentSceneId: string; currentIndex: number; currentCommands: { id: string }[]; commandStack: unknown[] }) {
        return [...this.operations.values(), ...this.completions.values()].some(op => {
            const c = op.request.continuation;
            return c?.kind === 'command' && c.wait && c.sceneId === state.currentSceneId && c.index === state.currentIndex
                && c.depth === state.commandStack.length && c.commandId === state.currentCommands[state.currentIndex]?.id;
        });
    }
    clear() { this.epoch++; for (const op of this.operations.values()) op.abort.abort(); this.operations.clear(); this.completions.clear(); this.chance.clear(); this.accepted.clear(); }
}
