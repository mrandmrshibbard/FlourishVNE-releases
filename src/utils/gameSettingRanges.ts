import type { GameSetting } from '../features/ui/types';

export function settingSliderRange(setting: GameSetting): { min: number; max: number; step: number } {
    if (setting === 'textSpeed') return { min: 10, max: 100, step: 1 };
    if (setting === 'autoAdvanceDelay') return { min: 0.5, max: 10, step: 0.5 };
    if (setting === 'textSize') return { min: 80, max: 150, step: 5 };
    return { min: 0, max: 1, step: 0.01 };
}

export function settingDefault(setting: GameSetting): number {
    if (setting === 'textSpeed') return 50;
    if (setting === 'autoAdvanceDelay') return 3;
    if (setting === 'textboxOpacity') return 1;
    if (setting === 'textSize') return 100;
    return 0.8;
}
