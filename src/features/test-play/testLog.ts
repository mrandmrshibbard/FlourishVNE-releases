import type { VNCondition } from '../../types/shared';

export interface TestLogEntry {
    id: number;
    sceneName: string;
    kind: 'branch' | 'command';
    branchName?: string;
    section?: 'first' | 'elseIf' | 'else';
    commandType?: string;
    conditions: VNCondition[];
    values: Record<string, string | number | boolean | undefined>;
    met: boolean;
}

export function conditionVariableIds(conditions: VNCondition[] | undefined): string[] {
    const ids: string[] = [];
    const walk = (list?: VNCondition[]) => {
        for (const c of list ?? []) {
            if (c.group) walk(c.group);
            for (const id of [c.variableId, c.compareVariableId]) if (id && !ids.includes(id)) ids.push(id);
        }
    };
    walk(conditions);
    return ids;
}

export class TestLog {
    private entries: TestLogEntry[] = [];
    private listeners = new Set<() => void>();
    private next = 0;
    static readonly KEEP = 40;
    add(entry: Omit<TestLogEntry, 'id' | 'values'>, variables: Record<string, string | number | boolean>) {
        const values: TestLogEntry['values'] = {};
        for (const id of conditionVariableIds(entry.conditions)) values[id] = variables[id];
        this.entries = [{ ...entry, values, id: ++this.next }, ...this.entries].slice(0, TestLog.KEEP);
        this.listeners.forEach(fn => fn());
    }
    clear() { if (this.entries.length) { this.entries = []; this.listeners.forEach(fn => fn()); } }
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
    snapshot = () => this.entries;
}
