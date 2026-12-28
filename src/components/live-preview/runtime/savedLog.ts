import type { HistoryEntry } from '../types/gameState';

type Fields = Record<string, any>;
interface Change { set?: Fields; gone?: string[] }
export interface PackedLog { version: 1; lists: any[][]; lines: Fields[] }

const PARTS = ['stageSnapshot', 'variablesSnapshot', 'musicSnapshot', 'runtimeSnapshot', 'uiState'] as const;

const isFields = (value: unknown): value is Fields => !!value && typeof value === 'object' && !Array.isArray(value);

function withoutPastClicks(snapshot: any): any {
    const characters = snapshot?.interactions?.characters;
    if (!isFields(characters) || !isFields(characters.chance)) return snapshot;
    const accepted = Array.isArray(characters.accepted) ? characters.accepted : [], recent = Array.isArray(characters.chance.recent) ? characters.chance.recent : [];
    if (!accepted.length && !recent.length) return snapshot;
    const running = new Set([characters.operations, characters.completions].flatMap(list => Array.isArray(list) ? list : []).map((op: any) => op?.attemptId));
    return { ...snapshot, interactions: { ...snapshot.interactions, characters: { ...characters, accepted: [],
        chance: { ...characters.chance, recent: recent.filter((attempt: any) => running.has(attempt?.id)) } } } };
}

export function packLog(history: HistoryEntry[] | undefined): PackedLog {
    const lists: any[][] = [], known = new Map<unknown, number>(), byContent = new Map<string, number>();
    const listNumber = (list: any[]): number => {
        const seen = known.get(list);
        if (seen !== undefined) return seen;
        const content = JSON.stringify(list);
        let at = byContent.get(content);
        if (at === undefined) { at = lists.push(list) - 1; byContent.set(content, at); }
        known.set(list, at);
        return at;
    };
    const last: Record<string, Map<string, string>> = {};
    const change = (part: string, value: Fields): Change => {
        const before = last[part], now = new Map<string, string>(), set: Fields = {}, out: Change = {};
        for (const [key, field] of Object.entries(value)) {
            const content = JSON.stringify(field);
            if (content === undefined) continue;
            now.set(key, content);
            if (before?.get(key) !== content) set[key] = field;
        }
        const gone = before ? [...before.keys()].filter(key => !now.has(key)) : [];
        if (Object.keys(set).length) out.set = set;
        if (gone.length) out.gone = gone;
        last[part] = now;
        return out;
    };
    const lines = (history ?? []).map(entry => {
        const line: Fields = { ...entry, ...(isFields(entry.runtimeSnapshot) ? { runtimeSnapshot: withoutPastClicks(entry.runtimeSnapshot) } : {}) };
        if (Array.isArray(entry.commandsSnapshot)) line.commandsSnapshot = listNumber(entry.commandsSnapshot);
        if (Array.isArray(entry.commandStackSnapshot)) line.commandStackSnapshot = entry.commandStackSnapshot.map((frame: any) =>
            Array.isArray(frame?.commands) ? { ...frame, commands: listNumber(frame.commands) } : frame);
        if (isFields(line.runtimeSnapshot) && isFields(line.runtimeSnapshot.uiState)) {
            const { uiState, ...rest } = line.runtimeSnapshot;
            line.runtimeSnapshot = rest; line.uiState = uiState;
        }
        for (const part of PARTS) if (isFields(line[part])) line[part] = change(part, line[part]);
        return line;
    });
    return { version: 1, lists, lines };
}

export function unpackLog(packed: any): HistoryEntry[] {
    if (!isFields(packed) || packed.version !== 1 || !Array.isArray(packed.lists) || !packed.lists.every(Array.isArray)
        || !Array.isArray(packed.lines) || !packed.lines.every(isFields)) return [];
    let readable = true;
    const list = (at: unknown): any[] => {
        const found = typeof at === 'number' ? packed.lists[at] : undefined;
        if (!found) readable = false;
        return found;
    };
    const last: Record<string, Fields> = {};
    const lines = packed.lines.map((line: Fields) => {
        const entry: Fields = { ...line };
        for (const part of PARTS) if (isFields(line[part])) {
            const now: Fields = { ...last[part], ...line[part].set };
            for (const key of Array.isArray(line[part].gone) ? line[part].gone : []) delete now[key];
            last[part] = now;
            entry[part] = structuredClone(now);
        }
        if (entry.uiState !== undefined) { entry.runtimeSnapshot = { ...entry.runtimeSnapshot, uiState: entry.uiState }; delete entry.uiState; }
        if (line.commandsSnapshot !== undefined) entry.commandsSnapshot = list(line.commandsSnapshot);
        if (Array.isArray(line.commandStackSnapshot)) entry.commandStackSnapshot = line.commandStackSnapshot.map((frame: any) =>
            typeof frame?.commands === 'number' ? { ...frame, commands: list(frame.commands) } : frame);
        return entry as HistoryEntry;
    });
    return readable ? lines : [];
}
