import type { VNCharacterAnimation } from './types';

export const IDLE_MIN_MS = 2000;
export const IDLE_MAX_MS = 6000;

export const waitSeconds = (ms: number) => Math.round(ms / 100) / 10;

export interface IdleWait {
    min: number;
    max: number;
    maxLower: boolean;
}

export function idleWait(anim: Pick<VNCharacterAnimation, 'idleMinMs' | 'idleMaxMs'>): IdleWait {
    const minMs = anim.idleMinMs ?? IDLE_MIN_MS, maxMs = anim.idleMaxMs ?? IDLE_MAX_MS;
    return { min: waitSeconds(minMs), max: waitSeconds(Math.max(minMs, maxMs)), maxLower: maxMs < minMs };
}
