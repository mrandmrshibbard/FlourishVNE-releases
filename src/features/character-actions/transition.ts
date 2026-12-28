import type { CSSProperties } from 'react';
import type { CharacterMotion } from './runtime';
import { characterCustomPosition } from './geometry';

export function characterMotionStyle(motion: CharacterMotion | undefined, stage: { width: number; height: number }): CSSProperties {
    if (!motion) return {};
    const progress = motion.duration ? Math.min(1, Math.max(0, motion.elapsed / motion.duration)) : 1;
    const visible = motion.action === 'show' ? progress : 1 - progress;
    if (motion.type === 'slide' && motion.from && motion.to) {
        const from = characterCustomPosition(motion.from, stage), to = characterCustomPosition(motion.to, stage);
        return { left: `${from.x + (to.x - from.x) * progress}%`, top: `${from.y + (to.y - from.y) * progress}%`, bottom: 'auto' };
    }
    if (motion.type === 'iris-in') return { clipPath: `circle(${visible * 150}% at 50% 50%)` };
    if (motion.type === 'wipe-right') return { clipPath: `inset(0 ${(1 - visible) * 100}% 0 0)` };
    return { opacity: visible };
}
