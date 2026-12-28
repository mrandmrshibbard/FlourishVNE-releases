
export interface ReplayState {
    lastShown: boolean;
    nonce: number;
    positionMs: number;
}

export function nextReplayState(prev: ReplayState | undefined, shown: boolean): ReplayState {
    if (!prev) {
        return { lastShown: shown, nonce: shown ? 1 : 0, positionMs: 0 };
    }
    if (prev.lastShown === shown) return prev;
    if (shown) return { ...prev, lastShown: true, nonce: prev.nonce + 1 };
    return { ...prev, lastShown: false };
}

export function needsFreshResource(mode: 'restart' | 'pause' | undefined, nonce: number): boolean {
    return mode === 'restart' && nonce > 0;
}
