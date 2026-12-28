
const KEY = 'flourish:leftWithoutSaving';
const ALL_SO_FAR = Number.MAX_SAFE_INTEGER;

function leftAt(): Map<string, number> {
    try {
        const stored = JSON.parse(sessionStorage.getItem(KEY) || '{}');
        if (Array.isArray(stored)) return new Map(stored.filter(id => typeof id === 'string').map(id => [id, ALL_SO_FAR]));
        return new Map(Object.entries(stored ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
    } catch { return new Map(); }
}

export function leftWithoutSaving(copy: { projectId: string; savedAt: number }): boolean {
    const at = leftAt().get(copy.projectId);
    return at !== undefined && copy.savedAt <= at;
}

export function markLeftWithoutSaving(projectId: string): void {
    try {
        const at = Object.fromEntries(leftAt());
        at[projectId] = Date.now();
        sessionStorage.setItem(KEY, JSON.stringify(at));
    } catch {  }
}
