
export const TEXT_EFFECT_TYPES = [
    'shake',
    'wave',
    'rainbow',
    'glitch',
    'pulse',
    'fade-in',
    'bounce',
    'typewriter-bounce',
    'shrink',
    'shrink-fade',
    'grow',
    'grow-fade',
] as const;

export type TextEffectName = typeof TEXT_EFFECT_TYPES[number];

export const TEXT_EFFECT_OPTIONS: readonly string[] = ['none', ...TEXT_EFFECT_TYPES];

export const TEXT_EFFECT_FALLBACK_LABELS: Record<string, string> = {
    none: 'None',
    shake: 'Shake',
    wave: 'Wave',
    rainbow: 'Rainbow',
    glitch: 'Glitch',
    pulse: 'Pulse',
    'fade-in': 'Fade in',
    bounce: 'Bounce',
    'typewriter-bounce': 'Typewriter bounce',
    shrink: 'Shrink as it types',
    'shrink-fade': 'Shrink and fade out',
    grow: 'Grow as it types',
    'grow-fade': 'Grow and fade in',
};
