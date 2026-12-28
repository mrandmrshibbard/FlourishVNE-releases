import type { VNProject } from '../../../types/project';
import type { VNCommand, WaitCommand } from '../../../features/scene/types';
import { EventExecution } from '../../../utils/eventExecution';
import { evaluateTypedConditions, typedValue, type RuntimeValues } from '../../../utils/runtimeRules';

export const BACKGROUND_COMMANDS = new Set(['SetVariable', 'RunScript', 'Wait', 'PlayMusic', 'StopMusic', 'ChangeMusic', 'PlaySoundEffect', 'StopSoundEffect', 'StartTimer', 'StopTimer',
    'ShowImage', 'HideImage', 'PlayCharacterAnimation', 'CharacterMovement',
    'UnlockAchievement',
    'SetCharacterPose']);
const FLOW_COMMANDS = new Set(['CallCommonEvent', 'BranchStart', 'BranchElseIf', 'BranchElse', 'BranchEnd', 'Group']);
export const runsInParallel = (type: string) => BACKGROUND_COMMANDS.has(type) || FLOW_COMMANDS.has(type);
export const neverEndsInParallel = (c: Pick<VNCommand, 'type'>) => {
    const w = c as WaitCommand;
    return c.type === 'Wait' && !!w.waitIndefinitelyForInput && !w.waitForCondition && !w.waitForItems;
};

export function parallelCallers(project: Pick<VNProject, 'commonEvents'>): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const parallel of Object.values(project.commonEvents ?? {})) {
        if (parallel?.trigger !== 'parallel') continue;
        const visited = new Set<string>([parallel.id]);
        const visit = (eventId: string) => {
            for (const c of Object.values(project.commonEvents?.[eventId]?.commands ?? {}) as any[]) {
                const target = c?.type === 'CallCommonEvent' ? c.commonEventId : undefined;
                if (!target || visited.has(target) || !project.commonEvents?.[target]) continue;
                visited.add(target);
                if (project.commonEvents[target].trigger !== 'parallel') out.set(target, [...(out.get(target) ?? []), parallel.name]);
                visit(target);
            }
        };
        visit(parallel.id);
    }
    return out;
}

export type ParallelWarning = { kind: 'skipped'; eventName: string; commandType: string } | { kind: 'clickWait'; eventName: string };

interface ParallelFrame { cursor: EventExecution; wait?: { command: WaitCommand; until: number; done?: () => boolean };
    script?: { done: boolean; values?: RuntimeValues } }
export class ParallelExecution {
    private frames = new Map<string, ParallelFrame>();
    private running = false;
    private cancelled = false;
    cancel() { this.cancelled = true; this.frames.clear(); }
    async tick(project: VNProject, globals: RuntimeValues, now: number,
        execute: (command: VNCommand, values: RuntimeValues) => Promise<RuntimeValues | undefined>,
        warn: (message: string, warning?: ParallelWarning) => void,
        holdAfter?: () => (() => boolean) | undefined): Promise<RuntimeValues> {
        if (this.running || this.cancelled) return {};
        this.running = true;
        const changes: RuntimeValues = {};
        try {
            const active = Object.values(project.commonEvents ?? {}).filter(e => e.enabled && e.trigger === 'parallel'
                && (!e.conditionVariableId || typedValue(globals[e.conditionVariableId] ?? project.variables[e.conditionVariableId]?.defaultValue, 'boolean') === true));
            for (const id of this.frames.keys()) if (!active.some(e => e.id === id)) this.frames.delete(id);
            for (const event of active) {
                let frame = this.frames.get(event.id);
                if (!frame) { frame = { cursor: new EventExecution(project, event.commands, event) }; this.frames.set(event.id, frame); }
                const view = { ...globals, ...changes };
                if (frame.script) {
                    if (!frame.script.done) continue;
                    const { values } = frame.script; frame.script = undefined;
                    for (const [id, value] of Object.entries(values ?? {})) if (value !== undefined && !frame.cursor.write(id, value)) changes[id] = value;
                }
                if (frame.wait) {
                    const { command: c, until, done } = frame.wait, values = frame.cursor.values(view);
                    const ready = done ? done() : c.waitForCondition ? evaluateTypedConditions(c.waitConditions, values, frame.cursor.definitions)
                        : c.waitForItems ? (c.targetItemIds ?? [])[c.itemsMode === 'any' ? 'some' : 'every'](id => {
                            const item = project.items?.[id]; return !!item && Number(values[item.countVariableId]) >= (c.targetItemCounts?.[id] ?? 1);
                        }) : !c.waitIndefinitelyForInput && now >= until;
                    if (!ready) continue;
                    frame.wait = undefined;
                }
                const entry = frame.cursor.next(view);
                if (!entry) { this.frames.delete(event.id); continue; }
                const c = entry.cmd;
                if (c.type === 'Group') continue;
                if (!BACKGROUND_COMMANDS.has(c.type)) {
                    warn(`${event.name}: ${c.type} cannot run in a parallel event.`, { kind: 'skipped', eventName: event.name, commandType: c.type });
                    continue;
                }
                if (c.type === 'Wait') {
                    if (neverEndsInParallel(c)) warn(`${event.name}: input waits need a called event; parallel waits use time, items or conditions.`, { kind: 'clickWait', eventName: event.name });
                    frame.wait = { command: c, until: now + Math.max(0, c.duration ?? 0) * 1000 }; continue;
                }
                if (c.type === 'RunScript') {
                    const script: NonNullable<ParallelFrame['script']> = { done: false };
                    frame.script = script;
                    execute(c, entry.variables).then(values => { script.values = values; script.done = true; }, () => { script.done = true; });
                    continue;
                }
                const result = await execute(c, entry.variables);
                if (this.cancelled) return {};
                const hold = holdAfter?.();
                if (hold) frame.wait = { command: c as unknown as WaitCommand, until: Infinity, done: hold };
                for (const [id, value] of Object.entries(result ?? {})) if (value !== undefined && value !== entry.variables[id]) {
                    if (!frame.cursor.write(id, value)) changes[id] = value;
                }
            }
            return changes;
        } finally { this.running = false; }
    }
}
