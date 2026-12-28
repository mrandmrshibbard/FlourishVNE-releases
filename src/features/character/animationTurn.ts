import type { VNCharacterAnimation } from './types';

export const TURN_PLAYS_MIN = 2;
export const TURN_PLAYS_MAX = 4;
export const TURN_MS_MIN = 3000;
export const TURN_MS_MAX = 8000;
export const TURN_PLAYS_LIMIT = 99;
export const TURN_MS_LIMIT = 600000;

export type TurnFields = Pick<VNCharacterAnimation, 'untilClicked' | 'turnPlaysMin' | 'turnPlaysMax' | 'turnMsMin' | 'turnMsMax'>;

export type AnimationTurn =
    | { kind: 'once' }
    | { kind: 'times'; min: number; max: number }
    | { kind: 'seconds'; minMs: number; maxMs: number };

const usable = (n: number | undefined): n is number => typeof n === 'number' && Number.isFinite(n);

export function animationTurn(anim: TurnFields): AnimationTurn {
    if (anim.untilClicked) return { kind: 'once' };
    const plays = [anim.turnPlaysMin, anim.turnPlaysMax].filter(usable);
    if (plays.length) {
        const whole = plays.map(n => Math.min(TURN_PLAYS_LIMIT, Math.max(1, Math.round(n))));
        return { kind: 'times', min: Math.min(...whole), max: Math.max(...whole) };
    }
    const ms = [anim.turnMsMin, anim.turnMsMax].filter(usable);
    if (ms.length) {
        const within = ms.map(n => Math.min(TURN_MS_LIMIT, Math.max(0, n)));
        return { kind: 'seconds', minMs: Math.min(...within), maxMs: Math.max(...within) };
    }
    return { kind: 'once' };
}

export const playsARun = (anim: TurnFields): boolean => animationTurn(anim).kind !== 'once';

export const repeatsForever = (anim: TurnFields & Pick<VNCharacterAnimation, 'loop'>): boolean => !!anim.loop && !playsARun(anim);

export function longestRunMs(anim: TurnFields & Pick<VNCharacterAnimation, 'durationMs'>): number {
    const dur = Math.max(1, anim.durationMs || 1), turn = animationTurn(anim);
    return turn.kind === 'times' ? turn.max * dur : turn.kind === 'seconds' ? turn.maxMs + dur : dur;
}

export function pickTurnPlays(turn: { min: number; max: number }, random: () => number = Math.random): number {
    return Math.min(turn.max, turn.min + Math.floor(random() * (turn.max - turn.min + 1)));
}

export function pickTurnMs(turn: { minMs: number; maxMs: number }, random: () => number = Math.random): number {
    return turn.minMs + random() * (turn.maxMs - turn.minMs);
}
