import type { AutoSaveMeta } from './storage';


function read<T>(key: string, empty: T): T { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? empty; } catch { return empty; } }
function write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {  } }

const SAVED = 'flourish:savedToFile';
const savedToFile = () => read<Record<string, number>>(SAVED, {});
export function noteSavedToFile(projectId: string): void {
    write(SAVED, Object.fromEntries(Object.entries({ ...savedToFile(), [projectId]: Date.now() }).sort((a, b) => b[1] - a[1]).slice(0, 100)));
}

export function hasUnsavedWork(copy: AutoSaveMeta): boolean {
    if (copy.unsaved === undefined) return true;
    return copy.unsaved && copy.savedAt > (savedToFile()[copy.projectId] ?? 0);
}

const SEEN = 'flourish:recoveryPromptSeen';
const nameOf = (copy: AutoSaveMeta) => `${copy.key}@${copy.savedAt}`;
export const recoveryPromptSeen = (copy: AutoSaveMeta): boolean => copy.unsaved === undefined && read<string[]>(SEEN, []).includes(nameOf(copy));
export function markRecoveryPromptSeen(copies: AutoSaveMeta[]): void {
    write(SEEN, [...new Set([...copies.filter(copy => copy.unsaved === undefined).map(nameOf), ...read<string[]>(SEEN, [])])].slice(0, 200));
}
