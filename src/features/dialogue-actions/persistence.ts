import type { VNProject } from '../../types/project';
import type { InteractionSnapshot, ActionRun } from '../player-controls/types';
import type { RuntimeDialogue } from './runtime';
import type { DialogueCheckpoint, ReadingProgress, VoiceProgress } from './checkpoint';
import { validateDialogueWaits, validActionDialogueContent } from './controller';
import { isRecord } from '../player-controls/runtimeIdentity';
import { textEffectStackIssue } from '../dialogue-effects/model';
import { textEffectGroupsIssue } from '../dialogue-effects/groups';

export interface DialogueSave {
    version: 1;
    active?: { id: string; presentation: RuntimeDialogue; checkpoint: DialogueCheckpoint };
    story?: { variables: Record<string, string | number | boolean>; reading?: ReadingProgress; voice?: VoiceProgress };
}
const fail = (): never => { throw Object.assign(Error('This save has incomplete dialogue. Your current game and saved slot have been kept.'), { code: 'dialogue_save_invalid' }); };
const number = (v: any, max = Number.MAX_SAFE_INTEGER) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const string = (v: any, max = 100000) => typeof v === 'string' && v.length <= max;
function variables(v: any) { if (!isRecord(v) || Object.keys(v).length > 16384 || Object.values(v).some(x => !['string','number','boolean'].includes(typeof x) || typeof x === 'number' && !Number.isFinite(x) || typeof x === 'string' && x.length > 1000000)) fail(); }
function reading(v: any, text?: string) {
    if (v === undefined) return;
    if (!isRecord(v) || !string(v.text) || text !== undefined && v.text !== text || !Number.isInteger(v.revealed)
        || !number(v.revealed, v.text.length) || !number(v.remainingMs, 86400000) || typeof v.initialDelay !== 'boolean') fail();
}
function voice(v: any) { if (v !== undefined && (!isRecord(v) || !number(v.time, 86400) || typeof v.ended !== 'boolean')) fail(); }
function spans(v: any, length: number, kind: 'effect' | 'size') {
    if (!Array.isArray(v) || v.length > 10000) fail();
    for (const s of v) if (!isRecord(s) || !Number.isInteger(s.start) || !Number.isInteger(s.end) || !number(s.start, length) || !number(s.end, length) || s.start > s.end
        || (kind === 'size' ? !number(s.scale, 100) : !string(s.effect, 100) || s.intensity !== undefined && !number(s.intensity, 100)
            || s.group !== undefined && textEffectGroupsIssue({version:1,groups:[s.group]}))) fail();
}
export function validateDialogueSave(input: unknown, interactions?: InteractionSnapshot, project?: Pick<VNProject, 'scenes' | 'uiScreens'>): asserts input is DialogueSave | undefined {
    try { validate(input, interactions, project); } catch { fail(); }
}
function validate(input: unknown, interactions?: InteractionSnapshot, project?: Pick<VNProject, 'scenes' | 'uiScreens'>) {
    const value: any = input;
    validateDialogueWaits(interactions?.dialogues, interactions?.runs ?? []);
    const active = interactions?.dialogues?.active;
    const requests = [...(active ? [active.request] : []), ...(interactions?.dialogues?.queue ?? [])];
    if (!value) { if (requests.length) fail(); return; }
    if (!isRecord(value) || value.version !== 1 || !!value.active !== !!active) fail();
    for (const request of requests) {
        if (request.menuOnly) fail();
        if (project && request.owner.kind === 'scene' && !project.scenes[request.owner.id]) fail();
        const run = interactions!.runs.find(r => r.id === request.runId)!;
        const frame = run.frames[run.frames.length - 1];
        const action = frame?.actions[frame.index - 1];
        if (action?.type !== 'DisplayDialogue' || (action as any).id !== request.actionId) fail();
    }
    if (value.active) {
        const { id, presentation: p, checkpoint: c } = value.active;
        if (id !== active!.request.id || !isRecord(p) || !isRecord(p.dialogue) || !isRecord(p.text) || !isRecord(c)) fail();
        variables(p.variables);
        const d = p.dialogue, t = p.text;
        if (!validActionDialogueContent({ ...d, typingBlip: d.blip ?? undefined }) || !string(d.characterName, 4096) || !string(d.characterColor, 1024)
            || t.cleanText !== active!.presentation.text || d.characterName !== active!.presentation.speaker
            || d.voiceAudioId !== active!.presentation.voiceAudioId || d.characterId !== active!.presentation.characterId
            || d.textboxThemeId !== active!.presentation.textboxThemeId) fail();
        if (d.nameTextEffects !== undefined && textEffectStackIssue(d.nameTextEffects)) fail();
        if (d.nameEffectSpans !== undefined) spans(d.nameEffectSpans, d.characterName.length, 'effect');
        spans(t.effectSpans, t.cleanText.length, 'effect'); spans(t.sizeSpans, t.cleanText.length, 'size');
        if (!Array.isArray(t.pauses) || t.pauses.length > 10000 || t.pauses.some((p: any) => !isRecord(p) || !Number.isInteger(p.index) || !number(p.index, t.cleanText.length) || !number(p.ms, 86400000))) fail();
        reading(c.reading, t.cleanText); voice(c.voice);
        if (!isRecord(c.clocks) || !isRecord(c.clocks.clocks) || Object.keys(c.clocks.clocks).length > 8 || c.clocks.identity !== id) fail();
        for (const [key, clock] of Object.entries(c.clocks.clocks) as [string, any][]) if (!key.startsWith(id + ':') || !isRecord(clock) || !number(clock.elapsedMs, 86400000) || typeof clock.completed !== 'boolean') fail();
        if (c.reading && c.reading.revealed !== active!.revealed) fail();
    }
    if (value.story !== undefined) {
        if (!isRecord(value.story)) fail(); variables(value.story.variables); reading(value.story.reading); voice(value.story.voice);
    }
}

export function retainedDialogueSave(value: DialogueSave | undefined, interactions: InteractionSnapshot | undefined, runs: ActionRun[]) {
    const ids = new Set(runs.map(r => r.id)), state = structuredClone(interactions?.dialogues);
    const saved = structuredClone(value);
    if (state) {
        if (state.active && !ids.has(state.active.request.runId)) { delete state.active; if (saved) delete saved.active; }
        state.queue = state.queue.filter(r => ids.has(r.runId));
    }
    return { dialogues: state, saved };
}

export function discardDialogueReturns(state: any, runs: readonly ActionRun[]) {
    const ids = new Set(runs.map(r => r.id));
    const keep = (queue: any) => Array.isArray(queue) ? queue.filter(q => !ids.has(q.orderedRunId)) : queue;
    state.pendingUIActions = keep(state.pendingUIActions);
    for (const frame of state.commandStack ?? []) frame.pendingUIActions = keep(frame.pendingUIActions);
}
