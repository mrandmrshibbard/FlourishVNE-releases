const SKIP_DELETE_CHECK = 'flourish:skipDeleteCheck';

export function skipDeleteCheck(): boolean {
    try { return localStorage.getItem(SKIP_DELETE_CHECK) === '1'; } catch { return false; }
}

export function setSkipDeleteCheck(on: boolean): void {
    try { if (on) localStorage.setItem(SKIP_DELETE_CHECK, '1'); else localStorage.removeItem(SKIP_DELETE_CHECK); } catch {  }
}
