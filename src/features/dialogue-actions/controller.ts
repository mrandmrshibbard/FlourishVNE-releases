import { groupedTextIssue } from '../dialogue-effects/groups';
import type { ActionRun, RuntimeOwner } from '../player-controls/types';
import { isRecord, validIdentity, validOpenOwner } from '../player-controls/runtimeIdentity';
import { textEffectStackIssue } from '../dialogue-effects/model';
import { TEXT_EFFECT_TYPES } from '../scene/textEffects';
import type { ActionDialogueContent, ActionDialogueSnapshot, ActiveDialogue, DialoguePresentation, DialogueRequest } from './contracts';

export const MAX_DIALOGUE_REQUESTS = 64;
const MAX_TEXT_LENGTH = 100000;
const finite = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const optionalId = (v: unknown) => v === undefined || v === null || validIdentity(v);
const optionalBoolean = (v: unknown) => v === undefined || typeof v === 'boolean';
const validLegacyEffect = (v: unknown) => v === undefined || isRecord(v)
    && (v.type === 'none' || TEXT_EFFECT_TYPES.includes(v.type))
    && (v.speed === undefined || finite(v.speed, .1, 5))
    && (v.intensity === undefined || finite(v.intensity, 0, 3));
const validTypingBlip = (v: unknown) => v === undefined || v === 'silent' || isRecord(v)
    && (v.audioId === null || validIdentity(v.audioId))
    && (v.mode === undefined || ['letter', 'word'].includes(v.mode))
    && (v.everyN === undefined || Number.isInteger(v.everyN) && finite(v.everyN, 1, 100000))
    && (v.volume === undefined || finite(v.volume, 0, 1))
    && (v.pitchWobble === undefined || finite(v.pitchWobble, 0, .5))
    && optionalBoolean(v.skipPunctuation)
    && (v.audioAdjust === undefined || isRecord(v.audioAdjust)
        && (v.audioAdjust.speed === undefined || finite(v.audioAdjust.speed, .25, 4))
        && optionalBoolean(v.audioAdjust.reverse) && optionalBoolean(v.audioAdjust.keepPitch));
export function validActionDialogueContent(c: unknown): c is ActionDialogueContent {
    return isRecord(c) && typeof c.text === 'string' && c.text.length <= MAX_TEXT_LENGTH
        && optionalId(c.characterId)
        && (c.characterSource === undefined || ['fixed', 'player'].includes(c.characterSource))
        && optionalId(c.voiceAudioId) && optionalId(c.textboxThemeId)
        && ['voiceDisabled', 'textEffectDisabled', 'timeLimitLocked', 'showTimer', 'noPunctuationPauses', 'showInHistory']
            .every(key => c[key] === undefined || typeof c[key] === 'boolean')
        && (c.textSpeed === undefined || finite(c.textSpeed, 0, 100))
        && (c.timeLimit === undefined || finite(c.timeLimit, 0, 86400))
        && validLegacyEffect(c.textEffect) && validTypingBlip(c.typingBlip)
        && (c.textEffects === undefined || !textEffectStackIssue(c.textEffects))
        && !groupedTextIssue(c.text,c.textEffectGroups)
        && !['append', 'appendPause', 'keepOpenDuringChoices', 'choices'].some(key => c[key] !== undefined);
}
const validRequest = (v: unknown): v is DialogueRequest => isRecord(v) && validIdentity(v.id) && validIdentity(v.runId)
    && validIdentity(v.actionId) && validOpenOwner(v.owner) && validActionDialogueContent(v.content)
    && (v.menuOnly === undefined || typeof v.menuOnly === 'boolean') && (!v.menuOnly || v.owner.kind === 'screen');
const validPresentation = (p: unknown): p is DialoguePresentation => isRecord(p) && typeof p.speaker === 'string'
    && p.speaker.length <= 4096 && typeof p.text === 'string' && p.text.length <= MAX_TEXT_LENGTH
    && optionalId(p.characterId) && optionalId(p.voiceAudioId) && optionalId(p.textboxThemeId);

export function validateActionDialogueSnapshot(value: unknown): asserts value is ActionDialogueSnapshot {
    const fail = () => { throw Error('Invalid saved action dialogue.'); };
    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.queue)
        || value.queue.length + (value.active ? 1 : 0) > MAX_DIALOGUE_REQUESTS) return fail();
    if (value.active !== undefined) {
        const active = value.active;
        if (!isRecord(active) || !validRequest(active.request) || !validPresentation(active.presentation)
            || !Number.isInteger(active.revealed) || !finite(active.revealed, 0, active.presentation.text.length)
            || !finite(active.elapsedMs) || !finite(active.voiceTime) || !['revealing', 'reading'].includes(active.phase)
            || active.phase === 'reading' && active.revealed !== active.presentation.text.length) return fail();
    }
    const ids = new Set<string>(), runs = new Set<string>();
    for (const request of [...(value.active ? [value.active.request] : []), ...value.queue]) {
        if (!validRequest(request) || ids.has(request.id) || runs.has(request.runId)) return fail();
        ids.add(request.id); runs.add(request.runId);
    }
}

export interface DialogueControllerHost {
    current(owner: RuntimeOwner, request?: DialogueRequest): boolean;
    eligible?(request: DialogueRequest): boolean;
    resolve(content: ActionDialogueContent, request: DialogueRequest): DialoguePresentation;
    complete(request: DialogueRequest): void;
    cancel(request: DialogueRequest): void;
    failed?(message: string): void;
    changed?(): void;
}
export class ActionDialogueController {
    private state: ActionDialogueSnapshot = { version: 1, queue: [] };
    private batching = 0;
    private promoting = false;
    constructor(private host: DialogueControllerHost) {}
    enqueue(request: DialogueRequest): string | undefined {
        if (!validRequest(request)) throw Error('Invalid action dialogue request.');
        if (!this.host.current(request.owner, request)) return;
        const requests = this.requests();
        const existing = requests.find(r => r.runId === request.runId);
        if (existing) {
            if (existing.actionId !== request.actionId) throw Error('Dialogue run is already waiting.');
            return existing.id;
        }
        if (requests.some(r => r.id === request.id)) throw Error('Duplicate dialogue request.');
        if (requests.length >= MAX_DIALOGUE_REQUESTS) throw Error('Too many dialogue requests.');
        this.state.queue.push(structuredClone(request));
        this.promote(); this.host.changed?.();
        return this.requests().some(r => r.id === request.id) ? request.id : undefined;
    }
    private requests(): DialogueRequest[] { return [...(this.state.active ? [this.state.active.request] : []), ...this.state.queue]; }
    private promote(): void {
        if (this.batching || this.promoting) return;
        this.promoting = true;
        try {
            while (!this.state.active && this.state.queue.length) {
                const index = this.state.queue.findIndex(r => !this.host.current(r.owner, r) || this.host.eligible?.(r) !== false);
                if (index < 0) break;
                const [request] = this.state.queue.splice(index, 1);
                if (!this.host.current(request.owner, request)) { this.host.cancel(structuredClone(request)); continue; }
                try {
                    const presentation = this.host.resolve(structuredClone(request.content), structuredClone(request));
                    if (!validPresentation(presentation)) throw Error('Dialogue could not be prepared.');
                    if (!this.host.current(request.owner, request)) { this.host.cancel(structuredClone(request)); continue; }
                    this.state.active = { request, presentation: structuredClone(presentation), revealed: 0, elapsedMs: 0,
                        voiceTime: 0, phase: presentation.text.length ? 'revealing' : 'reading' };
                } catch (error) {
                    this.host.cancel(structuredClone(request));
                    this.host.failed?.(error instanceof Error ? error.message : 'Dialogue could not be prepared.');
                }
            }
        } finally { this.promoting = false; }
    }
    active(): ActiveDialogue | undefined { return this.state.active && structuredClone(this.state.active); }
    update(id: string, progress: Partial<Pick<ActiveDialogue, 'revealed' | 'elapsedMs' | 'voiceTime' | 'phase'>>): boolean {
        const active = this.state.active;
        if (!active || active.request.id !== id || !this.host.current(active.request.owner, active.request)) return false;
        const next = { ...active, ...progress };
        validateActionDialogueSnapshot({ ...this.state, active: next });
        this.state.active = next; this.host.changed?.(); return true;
    }
    advance(id: string): 'reveal' | 'complete' | undefined {
        const active = this.state.active;
        if (!active || active.request.id !== id || !this.host.current(active.request.owner, active.request) || this.host.eligible?.(active.request) === false) return;
        if (active.phase === 'revealing') {
            this.update(id, { revealed: active.presentation.text.length, phase: 'reading' }); return 'reveal';
        }
        if (active.request.content.timeLimitLocked && (active.request.content.timeLimit ?? 0) > 0) return;
        this.finish(id); return 'complete';
    }
    finish(id: string): boolean {
        const active = this.state.active;
        if (!active || active.request.id !== id || !this.host.current(active.request.owner, active.request) || this.host.eligible?.(active.request) === false) return false;
        delete this.state.active;
        this.batching++;
        try { this.host.complete(structuredClone(active.request)); }
        finally { this.batching--; this.promote(); this.host.changed?.(); }
        return true;
    }
    retain(current: (owner: RuntimeOwner, request?: DialogueRequest) => boolean = this.host.current): void {
        const previous = this.state.active;
        const removed = this.requests().filter(r => !current(r.owner, r));
        if (this.state.active && !current(this.state.active.request.owner, this.state.active.request)) delete this.state.active;
        this.state.queue = this.state.queue.filter(r => current(r.owner, r));
        this.batching++;
        try { for (const request of removed) this.host.cancel(structuredClone(request)); }
        finally { this.batching--; this.promote(); if (removed.length || previous !== this.state.active) this.host.changed?.(); }
    }
    clear(): void { this.retain(() => false); }
    snapshot(): ActionDialogueSnapshot { return structuredClone(this.state); }
    restore(value: unknown): void {
        validateActionDialogueSnapshot(value);
        this.state = structuredClone(value); this.host.changed?.();
    }
    continueReady(): void { this.retain(); }
}

export function validateDialogueWaits(snapshot: ActionDialogueSnapshot | undefined,
    runs: readonly (Omit<ActionRun, 'waiting'> & { waiting?: { kind: string; requestId?: string } })[]): void {
    if (snapshot) validateActionDialogueSnapshot(snapshot);
    const requests = snapshot ? [...(snapshot.active ? [snapshot.active.request] : []), ...snapshot.queue] : [];
    const waits = runs.filter(run => run.waiting?.kind === 'dialogue');
    if (waits.length !== requests.length) throw Error('Incomplete dialogue continuation.');
    for (const request of requests) {
        const matches = waits.filter(run => run.id === request.runId && run.waiting?.requestId === request.id);
        if (matches.length !== 1 || matches[0].owner.kind !== request.owner.kind || matches[0].owner.id !== request.owner.id
            || matches[0].owner.visitId !== request.owner.visitId || matches[0].owner.phase) throw Error('Incomplete dialogue continuation.');
    }
}
