import type { VNUIAction } from '../../types/shared';
import type { ActionRun, RuntimeOwner } from './types';
import { ownerKey, validateActionLists, validateInteractionSnapshot } from './model';

export type ActionStep = void | { stop: true } | { wait: NonNullable<ActionRun['waiting']> };
export const dropAnimationWaits = (runs: ActionRun[]): ActionRun[] => runs.map(run => run.waiting?.kind === 'transition' && run.waiting.operationId === undefined
    ? (({ waiting: _left, ...rest }) => rest)(run) : run);
export class OrderedActionRunner {
    private runs = new Map<string, ActionRun>();
    private draining = new Set<string>();
    constructor(private execute: (action: VNUIAction, run: ActionRun) => ActionStep,
        private changed: () => void = () => {}, private failed: (message: string) => void = () => {}) {}
    start(listId: string, actions: VNUIAction[], owner: RuntimeOwner, options?: Pick<ActionRun, 'resumeAtCurrent' | 'closingSceneId'>): string | undefined {
        validateActionLists(actions);
        if (this.runs.size >= 128) { this.failed('Too many action lists are running. Try again when one finishes.'); return; }
        if ([...this.runs.values()].some(r => r.listId === listId && ownerKey(r.owner) === ownerKey(owner))) return;
        const id = crypto.randomUUID();
        const run = { id, listId, owner: { ...owner }, frames: [{ actions: structuredClone(actions), index: 0 }],
            ...(options?.resumeAtCurrent ? { resumeAtCurrent: true } : {}),
            ...(options?.closingSceneId !== undefined ? { closingSceneId: options.closingSceneId } : {}) };
        validateInteractionSnapshot({ version: 1, runs: [run], visuals: [], positions: {}, arrivals: {} });
        this.runs.set(id, run);
        this.changed(); this.drain(id); return id;
    }
    private drain(id: string): void {
        if (this.draining.has(id)) return;
        this.draining.add(id);
        try {
            let budget = 4096;
            while (budget-- > 0) {
                const run = this.runs.get(id);
                if (!run || run.waiting) return;
                const frame = run.frames.at(-1);
                if (!frame) { this.cancel(id); return; }
                if (frame.index >= frame.actions.length) { run.frames.pop(); continue; }
                const action = frame.actions[frame.index++];
                const result = this.execute(action, run);
                if (this.runs.get(id) !== run) return;
                if (result && 'stop' in result) { this.cancel(id); return; }
                if (result && 'wait' in result) { run.waiting = { ...result.wait }; this.changed(); return; }
            }
            this.cancel(id); this.failed('This action list is too long. Split it into smaller lists.');
        } catch (error) {
            this.cancel(id); this.failed(error instanceof Error ? error.message : 'This action list could not finish.');
        } finally { this.draining.delete(id); }
    }
    enter(id: string, actions: VNUIAction[]): void {
        const run = this.runs.get(id); if (!run) return;
        if (run.frames.length >= 64) throw Error('Too many nested action lists.');
        validateActionLists(actions); run.frames.push({ actions, index: 0 });
    }
    resume(id: string, expected?: NonNullable<ActionRun['waiting']>['kind']): void {
        const run = this.runs.get(id);
        if (!run || expected && run.waiting?.kind !== expected) return;
        delete run.waiting; this.drain(id); this.changed();
    }
    tick(elapsedMs: number, active: (owner: RuntimeOwner) => boolean): void {
        const ms = Math.max(0, Math.min(100, Number.isFinite(elapsedMs) ? elapsedMs : 0));
        for (const run of [...this.runs.values()]) {
            if (!active(run.owner) || run.waiting?.kind !== 'transition' || run.waiting.remainingMs === undefined) continue;
            run.waiting.remainingMs = Math.max(0, run.waiting.remainingMs - ms);
            if (!run.waiting.remainingMs) this.resume(run.id, 'transition');
        }
    }
    has(id: string): boolean { return this.runs.has(id); }
    blocksStory(sceneId: string): boolean {
        return [...this.runs.values()].some(run => (run.owner.kind === 'scene' && run.owner.id === sceneId || run.owner.phase === 'closing' && run.closingSceneId === sceneId) && run.waiting?.kind !== 'event');
    }
    hasOwner(owner: RuntimeOwner): boolean { return [...this.runs.values()].some(r => ownerKey(r.owner) === ownerKey(owner)); }
    cancel(id: string): void { if (this.runs.delete(id)) this.changed(); }
    cancelOwner(owner: RuntimeOwner): void { for (const run of [...this.runs.values()]) if (ownerKey(run.owner) === ownerKey(owner)) this.cancel(run.id); }
    clear(): void { if (this.runs.size) { this.runs.clear(); this.changed(); } }
    snapshot(): ActionRun[] { return structuredClone([...this.runs.values()]); }
    isRunning(listId: string, owner: RuntimeOwner): boolean { return [...this.runs.values()].some(run => run.listId === listId && ownerKey(run.owner) === ownerKey(owner)); }
    restore(runs: ActionRun[]): void {
        validateInteractionSnapshot({ version: 1, runs, visuals: [], positions: {}, arrivals: {} });
        const restored = new Map(structuredClone(runs).map(run => [run.id, run]));
        this.runs = restored; this.draining.clear(); this.changed();
    }
    continueReady(): void { for (const run of [...this.runs.values()]) if (!run.waiting) this.drain(run.id); }
}
