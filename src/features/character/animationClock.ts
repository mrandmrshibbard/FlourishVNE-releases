export interface CharacterAnimationClock {
    appear: number;
    manualKey?: string;
    manualStart: number;
    real?: number;
    scaled?: number;
    motions?: Map<string, { since: number; scaled: number }>;
}

export function advanceAnimationClock(clock: CharacterAnimationClock, now: number, rate: number): number {
    if (clock.real === undefined || clock.scaled === undefined) { clock.real = now; clock.scaled = now; }
    clock.scaled += Math.max(0, now - clock.real) * rate;
    clock.real = now;
    return clock.scaled;
}

export function resumeAnimationClocks(clocks: Iterable<CharacterAnimationClock>, now: number): void {
    for (const clock of clocks) if (clock.real !== undefined) clock.real = now;
}
