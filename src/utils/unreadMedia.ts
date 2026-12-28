const unread = new Map<string, { filePath: string; count: number }>();
const samePath = (a: string, b: string) => a.replace(/\\/g, '/') === b.replace(/\\/g, '/');

export function noteUnreadMedia(projectId: string, filePath: string | undefined, names: readonly string[]): void {
    if (!filePath || !names.length) { unread.delete(projectId); return; }
    unread.set(projectId, { filePath, count: names.length });
}

export function unreadMediaFor(projectId: string, filePath: string | undefined): number {
    const entry = unread.get(projectId);
    return entry && filePath && samePath(entry.filePath, filePath) ? entry.count : 0;
}

export function forgetUnreadMedia(projectId: string): void {
    unread.delete(projectId);
}
