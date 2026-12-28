import type { VNProject } from '../types/project';
import type { VNVariable } from '../features/variables/types';
import type { VNCommand } from '../features/scene/types';
import type { VNCommonEvent } from '../types/commonEvents';
import { evaluateTypedConditions, typedValue, type RuntimeValues } from './runtimeRules';

export function eventVariableDefinitions(project: VNProject): Record<string, VNVariable> {
    const definitions = { ...project.variables };
    for (const event of Object.values(project.commonEvents ?? {})) for (const p of event.parameters ?? []) {
        if (!definitions[p.id]) definitions[p.id] = { ...p, scope: 'local' };
    }
    return definitions;
}
export function eventArguments(event: VNCommonEvent, call: { arguments?: RuntimeValues; argumentVariables?: Record<string, string> }, values: RuntimeValues): RuntimeValues {
    const result: RuntimeValues = {};
    for (const p of event.parameters ?? []) {
        const raw = call.argumentVariables?.[p.id] !== undefined ? values[call.argumentVariables[p.id]] : call.arguments?.[p.id] ?? p.defaultValue;
        result[p.id] = typedValue(raw, p.type) ?? typedValue(p.defaultValue, p.type);
    }
    return result;
}
interface Frame { commands: VNCommand[]; index: number; event?: VNCommonEvent; locals: RuntimeValues; outerCall?: string; }
export interface ExecutionEntry { cmd: VNCommand; variables: RuntimeValues; ce?: { eventId: string; eventName: string; callCommandId: string; ceIndex: number }; }

export class EventExecution {
    private frames: Frame[];
    readonly definitions: Record<string, VNVariable>;
    constructor(private project: VNProject, commands: VNCommand[], event?: VNCommonEvent) {
        this.definitions = eventVariableDefinitions(project);
        this.frames = [{ commands: Object.values(commands), index: 0, event, locals: event ? eventArguments(event, {}, {}) : {} }];
    }
    values(globals: RuntimeValues): RuntimeValues { return Object.assign({}, globals, ...this.frames.map(f => f.locals)); }
    write(id: string, value: string | number | boolean): boolean {
        for (let i = this.frames.length - 1; i >= 0; i--) if (Object.hasOwn(this.frames[i].locals, id)) {
            this.frames[i].locals[id] = value; return true;
        }
        return false;
    }
    next(globals: RuntimeValues): ExecutionEntry | undefined {
        for (let budget = 0; budget < 512 && this.frames.length; budget++) {
            const f = this.frames[this.frames.length - 1];
            if (f.index >= f.commands.length) { this.frames.pop(); continue; }
            const index = f.index++, cmd = f.commands[index] as any, values = this.values(globals);
            if (!cmd) continue;
            const end = () => f.commands.findIndex((c: any, i) => i > index && c.type === 'BranchEnd' && c.branchId === cmd.branchId);
            if (cmd.type === 'BranchStart') {
                if (evaluateTypedConditions(cmd.conditions, values, this.definitions)) continue;
                const finish = end();
                let selected = -1;
                for (let i = index + 1; i < (finish < 0 ? f.commands.length : finish); i++) {
                    const alternative = f.commands[i] as any;
                    if (alternative.branchId === cmd.branchId && (alternative.type === 'BranchElse'
                        || alternative.type === 'BranchElseIf' && evaluateTypedConditions(alternative.conditions, values, this.definitions))) { selected = i; break; }
                }
                f.index = selected >= 0 ? selected + 1 : finish >= 0 ? finish + 1 : f.commands.length;
                continue;
            }
            if (cmd.type === 'BranchElse' || cmd.type === 'BranchElseIf') { const finish = end(); f.index = finish >= 0 ? finish + 1 : f.commands.length; continue; }
            if (cmd.type === 'BranchEnd' || !evaluateTypedConditions(cmd.conditions, values, this.definitions)) continue;
            if (cmd.type === 'CallCommonEvent') {
                const event = this.project.commonEvents?.[cmd.commonEventId];
                if (!event?.enabled || this.frames.length >= 32 || this.frames.some(frame => frame.event?.id === event.id)) continue;
                this.frames.push({ commands: Object.values(event.commands), index: 0, event, locals: eventArguments(event, cmd, values), outerCall: f.outerCall ?? cmd.id });
                continue;
            }
            return { cmd, variables: values, ...(f.event ? { ce: { eventId: f.event.id, eventName: f.event.name, callCommandId: f.outerCall ?? cmd.id, ceIndex: index } } : {}) };
        }
        return undefined;
    }
}
