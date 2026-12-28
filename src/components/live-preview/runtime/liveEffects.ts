import type React from 'react';
import type { VNLiveEffect } from '../../../types/shared';

const KEYFRAME: Record<VNLiveEffect['type'], string> = {
    shake: 'vnLiveShake',
    pop: 'vnLivePopIn',
    bounce: 'vnLiveBounceIn',
    wobble: 'vnLiveWobble',
    spin: 'vnLiveSpinIn',
    glitch: 'vnLiveGlitch',
    flicker: 'vnLiveFlickerIn',
    glow: 'vnLiveGlowFlash',
};

const DEFAULT_DURATION: Record<VNLiveEffect['type'], number> = {
    shake: 0.5,
    pop: 0.4,
    bounce: 0.4,
    wobble: 0.8,
    spin: 0.6,
    glitch: 0.5,
    flicker: 0.7,
    glow: 0.9,
};

const DEFAULT_GLOW_COLOR = '#ffd24d';

export function liveEffectsAnimationStyle(effects: VNLiveEffect[] | undefined, hidden: boolean): React.CSSProperties {
    if (!effects?.length) return {};
    if (hidden) return { animation: 'none' };
    const parts: string[] = [];
    const style: React.CSSProperties & Record<string, string> = {};
    for (const effect of effects) {
        const one = liveEffectStyle(effect, false) as Record<string, string>;
        if (one.animation) parts.push(one.animation);
        for (const [k, v] of Object.entries(one)) if (k.startsWith('--')) style[k] = v;
    }
    if (parts.length) style.animation = parts.join(', ');
    return style;
}

export function liveEffectStyle(effect: VNLiveEffect, hidden: boolean): React.CSSProperties {
    const keyframe = KEYFRAME[effect.type];
    if (!keyframe) return {};
    if (hidden) return { animation: 'none' };
    const dur = effect.duration !== undefined && effect.duration > 0
        ? effect.duration
        : DEFAULT_DURATION[effect.type];
    const style: React.CSSProperties & Record<string, string> = {
        animation: `${keyframe} ${dur}s ${effect.type === 'glitch' ? 'steps(2, jump-none)' : 'ease'}`,
    };
    if (effect.type === 'shake') {
        const px = effect.intensity !== undefined && effect.intensity > 0 ? effect.intensity : 6;
        style['--live-shake-px'] = `${px}px`;
    }
    if (effect.type === 'glow') {
        style['--live-glow-color'] = effect.color || DEFAULT_GLOW_COLOR;
    }
    return style;
}
