import type { VNID } from '../../types';
import type { VNCharacter, VNCharacterAnimation } from './types';
import { animationForPose } from './poseVersions';
import { playsUntilClicked } from './spriteAnim';
import { repeatsForever, longestRunMs } from './animationTurn';

export interface AnimationWait {
    characterId: VNID;
    animationId: VNID;
    afterRun: number;
    since: number;
    started?: string;
    done: () => void;
}

export interface PlayedState {
    animationId?: VNID | null;
    run?: number;
    playing: boolean;
}

export const ANIMATION_WAIT_START_MS = 10000;

export function settleAnimationWaits(waits: AnimationWait[], characterId: VNID, state: PlayedState | null, now: number, startWithinMs = ANIMATION_WAIT_START_MS): AnimationWait[] {
    const left: AnimationWait[] = [];
    for (const w of waits) {
        if (w.characterId !== characterId) { left.push(w); continue; }
        let over = !state;
        if (state && !w.started) {
            if (state.animationId === w.animationId && (state.run ?? 0) > w.afterRun) w.started = `${w.animationId}#${state.run ?? 0}`;
            else over = now - w.since > startWithinMs;
        }
        if (state && w.started) over = `${state.animationId ?? ''}#${state.run ?? 0}` !== w.started || !state.playing;
        if (over) w.done(); else left.push(w);
    }
    return left;
}

export function animationToWaitFor(character: Pick<VNCharacter, 'poses' | 'animations'> | undefined, animationId: VNID | null | undefined, poseId?: VNID | null): VNCharacterAnimation | undefined {
    if (!character || !animationId || !character.animations?.[animationId]) return undefined;
    const anim = animationForPose(character, animationId, poseId);
    if (!anim || repeatsForever(anim) || playsUntilClicked(anim)) return undefined;
    return anim;
}

export function animationWaitLimitMs(anim: Pick<VNCharacterAnimation, 'durationMs' | 'speedMin' | 'speedMax' | 'untilClicked' | 'turnPlaysMin' | 'turnPlaysMax' | 'turnMsMin' | 'turnMsMax'>, rate = 1): number {
    const slowest = Math.max(1, Math.min(anim.speedMin ?? 100, anim.speedMax ?? anim.speedMin ?? 100)) / 100;
    return Math.round(longestRunMs(anim) / slowest / Math.max(0.05, rate) * 2 + 2000);
}
