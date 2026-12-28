import type { VNCharacterAnimation } from './types';
import { animationTurn, repeatsForever, TURN_PLAYS_MIN, TURN_PLAYS_MAX, TURN_MS_MIN, TURN_MS_MAX } from './animationTurn';

export type AnimationTrigger = NonNullable<VNCharacterAnimation['trigger']>;
export type PlayCount = 'once' | 'repeat' | 'untilClicked' | 'untilClickedOnce' | 'times' | 'seconds';

type Fields = Pick<VNCharacterAnimation, 'trigger' | 'loop' | 'untilClicked' | 'turnPlaysMin' | 'turnPlaysMax' | 'turnMsMin' | 'turnMsMax'>;
type TurnUpdate = Pick<VNCharacterAnimation, 'turnPlaysMin' | 'turnPlaysMax' | 'turnMsMin' | 'turnMsMax'>;
const withoutTurn = (anim: Fields): Partial<TurnUpdate> => {
    const out: Partial<TurnUpdate> = {};
    for (const k of ['turnPlaysMin', 'turnPlaysMax', 'turnMsMin', 'turnMsMax'] as const) if (anim[k] !== undefined) out[k] = undefined;
    return out;
};
const triggerOf = (anim: Pick<VNCharacterAnimation, 'trigger'>): AnimationTrigger => anim.trigger ?? 'manual';

export function playCountChoices(trigger: AnimationTrigger): PlayCount[] {
    switch (trigger) {
        case 'manual': return ['once', 'times', 'seconds', 'repeat'];
        case 'always': return ['repeat', 'once', 'times', 'seconds'];
        case 'idle': return ['once', 'times', 'seconds', 'untilClicked', 'untilClickedOnce'];
        default: return [];
    }
}

export function playCountOf(anim: Fields): PlayCount | null {
    const trigger = triggerOf(anim);
    if (trigger === 'speaking') return null;
    if (trigger === 'idle') {
        if (anim.untilClicked) return anim.loop ? 'untilClicked' : 'untilClickedOnce';
        const turn = animationTurn(anim);
        return turn.kind === 'once' ? 'once' : turn.kind;
    }
    { const turn = animationTurn(anim); if (turn.kind !== 'once') return turn.kind; }
    return anim.loop ? 'repeat' : 'once';
}

export function playCountUpdate(anim: Fields, choice: PlayCount): Partial<Pick<VNCharacterAnimation, 'loop' | 'untilClicked'> & TurnUpdate> {
    if (triggerOf(anim) === 'idle') {
        if (choice === 'untilClicked') return { untilClicked: true, loop: true, ...withoutTurn(anim) };
        if (choice === 'untilClickedOnce') return { untilClicked: true, loop: undefined, ...withoutTurn(anim) };
        if (choice === 'times') {
            const now = animationTurn({ ...anim, untilClicked: undefined });
            return { untilClicked: undefined, loop: true, ...withoutTurn(anim), ...(now.kind === 'times' ? { turnPlaysMin: now.min, turnPlaysMax: now.max } : { turnPlaysMin: TURN_PLAYS_MIN, turnPlaysMax: TURN_PLAYS_MAX }) };
        }
        if (choice === 'seconds') {
            const now = animationTurn({ ...anim, untilClicked: undefined });
            return { untilClicked: undefined, loop: true, ...withoutTurn(anim), ...(now.kind === 'seconds' ? { turnMsMin: now.minMs, turnMsMax: now.maxMs } : { turnMsMin: TURN_MS_MIN, turnMsMax: TURN_MS_MAX }) };
        }
        return { untilClicked: undefined, ...withoutTurn(anim) };
    }
    if (choice === 'times' || choice === 'seconds') {
        const now = animationTurn({ ...anim, untilClicked: undefined });
        const tidy = anim.untilClicked !== undefined ? { untilClicked: undefined } : {};
        return choice === 'times'
            ? { ...tidy, loop: true, ...withoutTurn(anim), ...(now.kind === 'times' ? { turnPlaysMin: now.min, turnPlaysMax: now.max } : { turnPlaysMin: TURN_PLAYS_MIN, turnPlaysMax: TURN_PLAYS_MAX }) }
            : { ...tidy, loop: true, ...withoutTurn(anim), ...(now.kind === 'seconds' ? { turnMsMin: now.minMs, turnMsMax: now.maxMs } : { turnMsMin: TURN_MS_MIN, turnMsMax: TURN_MS_MAX }) };
    }
    return { loop: choice === 'repeat' ? true : undefined, ...withoutTurn(anim) };
}

export function triggerUpdate(anim: Fields, trigger: AnimationTrigger): Partial<Pick<VNCharacterAnimation, 'trigger' | 'loop'>> {
    return { trigger, ...(trigger === 'always' && triggerOf(anim) !== 'always' && !anim.loop ? { loop: true } : {}) };
}

export function showsWhenItEnds(anim: Fields): boolean {
    const trigger = triggerOf(anim);
    return (trigger === 'manual' || trigger === 'always') && !repeatsForever(anim);
}
