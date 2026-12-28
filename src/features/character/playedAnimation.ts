
export type PendingPlays = Map<string, { key: string; at: number }>;

export const PENDING_PLAY_MS = 1000;

export function playedAnimationStillPlaying(o: {
    characterId: string;
    animationId: string;
    stageCharacter: { activeManualAnimationId?: string | null; activeManualAnimationRun?: number } | undefined;
    playingId: string | undefined;
    clockKey: string | undefined;
    active: readonly string[] | undefined;
    pending: PendingPlays;
    now: number;
}): boolean {
    const c = o.stageCharacter;
    if (!c || c.activeManualAnimationId !== o.animationId) { o.pending.delete(o.characterId); return false; }
    const key = `${o.animationId}#${c.activeManualAnimationRun ?? 0}`;
    if (o.clockKey === key) {
        o.pending.delete(o.characterId);
        return !!o.playingId && !!o.active?.includes(o.playingId);
    }
    const waiting = o.pending.get(o.characterId);
    if (!waiting || waiting.key !== key) { o.pending.set(o.characterId, { key, at: o.now }); return true; }
    return o.now - waiting.at < PENDING_PLAY_MS;
}
