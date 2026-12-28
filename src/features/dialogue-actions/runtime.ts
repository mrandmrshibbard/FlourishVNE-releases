import type { VNProject } from '../../types/project';
import type { DisplayDialogueAction } from '../../types/shared';
import type { ActionRun } from '../player-controls/types';
import type { OrderedActionRunner, ActionStep } from '../player-controls/actionRunner';
import { ActionDialogueController, type DialogueControllerHost } from './controller';
import type { ActionDialogueContent, DialoguePresentation, DialogueRequest } from './contracts';
import { prepareDialogue } from '../../components/live-preview/command-handlers/dialogueHandler';
import { processDialogueText } from '../../components/live-preview/dialogueTextCodes';
import { interpolateVariables } from '../../utils/variableInterpolation';
import { sampleReading, type ReadingChannel, type DialogueCheckpoint } from './checkpoint';
import type { DialogueSave } from './persistence';
import type { ActionDialogueSnapshot } from './contracts';

type Variables = Record<string, string | number | boolean>;
export interface RuntimeDialogue {
    dialogue: ReturnType<typeof prepareDialogue>;
    text: ReturnType<typeof processDialogueText>;
    variables: Variables;
}
export interface ActionDialogueHost {
    current: DialogueControllerHost['current'];
    eligible: NonNullable<DialogueControllerHost['eligible']>;
    context(request: DialogueRequest): { project: VNProject; variables: Variables };
    changed(): void;
    failed(message: string): void;
    beforeComplete?(request: DialogueRequest): void;
}

const presentationOf = ({ dialogue, text }: RuntimeDialogue): DialoguePresentation => ({ speaker: dialogue.characterName, text: text.cleanText, characterId: dialogue.characterId,
    voiceAudioId: dialogue.voiceAudioId, textboxThemeId: dialogue.textboxThemeId });

export class ActionDialogueRuntime {
    readonly controller: ActionDialogueController;
    private prepared = new Map<string, RuntimeDialogue>();
    reading: ReadingChannel = {};
    checkpoint: DialogueCheckpoint = { clocks: { clocks: {} } };
    constructor(private runner: OrderedActionRunner, public host: ActionDialogueHost) {
        this.controller = new ActionDialogueController({
            current: (owner, request) => this.host.current(owner, request) && (!request || runner.has(request.runId)),
            eligible: request => this.host.eligible(request),
            resolve: (content, request) => {
                const { project, variables: live } = this.host.context(request);
                const prepared = this.prepare(content, project, structuredClone(live));
                this.prepared.set(request.id, prepared);
                this.reading = {};
                this.checkpoint = { clocks: { identity: request.id, clocks: {} } };
                return presentationOf(prepared);
            },
            complete: request => {
                this.prepared.delete(request.id);
                const waiting = runner.snapshot().find(r => r.id === request.runId)?.waiting;
                if (waiting?.kind === 'dialogue' && waiting.requestId === request.id) runner.resume(request.runId, 'dialogue');
            },
            cancel: request => { this.prepared.delete(request.id); runner.cancel(request.runId); },
            failed: message => this.host.failed(message),
            changed: () => this.host.changed(),
        });
    }
    private prepare(content: ActionDialogueContent, project: VNProject, variables: Variables): RuntimeDialogue {
        const dialogue = prepareDialogue(content, { project, playerState: { variables }, runtimeVariables: variables });
        if (!project.characters[dialogue.characterId ?? '']) dialogue.characterId = null;
        if (!project.audio[dialogue.voiceAudioId ?? '']) dialogue.voiceAudioId = null;
        return { dialogue, text: processDialogueText(content.text, s => interpolateVariables(s, variables, project), content.textEffectGroups), variables };
    }
    sayAgain(live: { project: VNProject; piece<T>(value: T): T }) {
        const state = this.controller.snapshot(), { active } = state;
        if (!active && !state.queue.length) return;
        state.queue = state.queue.map(request => ({ ...request, content: live.piece(request.content) }));
        const was = active && this.prepared.get(active.request.id);
        if (active && was) {
            active.request.content = live.piece(active.request.content);
            const now = this.prepare(active.request.content, live.project, was.variables), length = now.text.cleanText.length;
            this.prepared.set(active.request.id, now);
            active.presentation = presentationOf(now);
            if (now.text.cleanText !== was.text.cleanText) {
                this.reading = { saved: { text: now.text.cleanText, revealed: length, remainingMs: 0, initialDelay: false } };
                this.checkpoint.reading = this.reading.saved;
                active.revealed = length; active.phase = 'reading';
            }
        }
        this.controller.restore(state);
    }
    start(action: DisplayDialogueAction, run: ActionRun, menuOnly: boolean): ActionStep {
        if (run.owner.phase) throw Error('Display Dialogue cannot run when a screen closes. Move it before Close Screen.');
        const id = this.controller.enqueue({ id: crypto.randomUUID(), actionId: action.id, runId: run.id,
            owner: run.owner, content: action, ...(menuOnly ? { menuOnly: true } : {}) });
        return id ? { wait: { kind: 'dialogue', requestId: id } } : { stop: true };
    }
    active() { return this.controller.active(); }
    presentation() { const active = this.active(); return active && this.prepared.get(active.request.id); }
    visible() { const active = this.active(); return !!active && this.host.current(active.request.owner, active.request)
        && this.runner.has(active.request.runId) && this.host.eligible(active.request); }
    pending() { const state = this.controller.snapshot(); return !!state.active || state.queue.length > 0; }
    finish(id: string) {
        const active = this.active();
        if (!active || active.request.id !== id || !this.visible()) return false;
        this.host.beforeComplete?.(active.request);
        return this.controller.finish(id);
    }
    snapshot(): { dialogues: ActionDialogueSnapshot; saved: DialogueSave } {
        const dialogues = this.controller.snapshot(), presentation = this.presentation();
        const saved: DialogueSave = { version: 1 };
        if (dialogues.active && presentation) {
            const checkpoint = structuredClone({ ...this.checkpoint, reading: sampleReading(this.reading) });
            const a = dialogues.active;
            a.revealed = checkpoint.reading?.revealed ?? 0;
            a.phase = a.revealed === a.presentation.text.length ? 'reading' : 'revealing';
            a.voiceTime = checkpoint.voice?.time ?? 0;
            a.elapsedMs = Object.values(checkpoint.clocks.clocks)[0]?.elapsedMs ?? 0;
            saved.active = { id: a.request.id, presentation: structuredClone(presentation), checkpoint };
        }
        return { dialogues, saved };
    }
    restore(dialogues?: ActionDialogueSnapshot, saved?: DialogueSave) {
        this.prepared.clear(); this.reading = {}; this.checkpoint = { clocks: { clocks: {} } };
        if (saved?.active) {
            this.prepared.set(saved.active.id, structuredClone(saved.active.presentation));
            this.checkpoint = structuredClone(saved.active.checkpoint);
            this.reading = { saved: this.checkpoint.reading };
        }
        this.controller.restore(dialogues ?? { version: 1, queue: [] });
    }
    sync() { this.controller.continueReady(); }
    clear() { this.controller.clear(); this.prepared.clear(); this.reading = {}; this.checkpoint = { clocks: { clocks: {} } }; }
}
