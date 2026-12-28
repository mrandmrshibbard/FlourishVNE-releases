import { VNMiniGameConfig, VNMiniGameStage } from '../types/miniGames';
import { createDefaultMiniGame, createDefaultStage } from './miniGameFactory';

type T = (key: string, fallback: string) => string;
export interface MiniGameTemplate {
    id: string;
    glyph: string;
    name: (t: T) => string;
    desc: (t: T) => string;
    build: (t: T) => VNMiniGameConfig;
}

const gid = (p: string) => `${p}-${Math.random().toString(36).substring(2, 9)}`;
const oneStage = (type: VNMiniGameStage['stageType'], name: string, stage: Record<string, unknown>, game: Partial<VNMiniGameConfig> = {}): VNMiniGameConfig => {
    const g = createDefaultMiniGame(type, name);
    return { ...g, ...game, stages: [{ ...createDefaultStage(type), ...stage } as VNMiniGameStage] };
};

export const MINI_GAME_TEMPLATES: MiniGameTemplate[] = [
    {
        id: 'fishing', glyph: '🎣',
        name: t => t('miniGames.tpl.fishing', 'Go fishing'),
        desc: t => t('miniGames.tpl.fishingDesc', 'A timing meter: reel in three fish. It gets faster each catch.'),
        build: t => oneStage('meter', t('miniGames.tpl.fishing', 'Go fishing'), {
            icon: '🎣', hitsNeeded: 3, zonePct: 22, sweepSec: 1.3, speedUpPct: 10,
            barColor: '#0c4a6e', zoneColor: '#38bdf8', needleColor: '#fde047',
            instructions: t('miniGames.tpl.fishingDo', 'Reel it in: stop the needle in the blue zone!'),
        }),
    },
    {
        id: 'lockpick', glyph: '🔓',
        name: t => t('miniGames.tpl.lockpick', 'Pick the lock'),
        desc: t => t('miniGames.tpl.lockpickDesc', 'Move the pick to find the sweet spot, then turn the lock. Force it and the pick breaks: three picks.'),
        build: t => oneStage('lockpick', t('miniGames.tpl.lockpick', 'Pick the lock'), {
            sweetSpotDeg: 16, breakSec: 1.2, plateColor: '#57534e', coreColor: '#d6b36a', pickColor: '#e5e7eb',
            instructions: t('miniGames.tpl.lockpickDo', 'Find the sweet spot, then turn. Don’t force it!'),
        }, { mistakeLimit: 3 }),
    },
    {
        id: 'window', glyph: '🪟',
        name: t => t('miniGames.tpl.window', 'Clean the window'),
        desc: t => t('miniGames.tpl.windowDesc', 'Wipe away: scrub the grime off to see what’s behind it.'),
        build: t => oneStage('wipe', t('miniGames.tpl.window', 'Clean the window'), {
            coverColor: '#8b8370', brushStyle: 'sponge', brushSize: 14, winRevealPercent: 75,
            instructions: t('miniGames.tpl.windowDo', 'Wipe the grime off the window!'),
        }),
    },
    {
        id: 'photo', glyph: '🖼️',
        name: t => t('miniGames.tpl.photo', 'Fix the photo'),
        desc: t => t('miniGames.tpl.photoDesc', 'A sliding puzzle with the starter picture. Swap in your own photo.'),
        build: t => oneStage('sliding', t('miniGames.tpl.photo', 'Fix the photo'), {
            gridSize: 3, showReference: true,
            instructions: t('miniGames.tpl.photoDo', 'Slide the pieces back to fix the photo.'),
        }),
    },
    {
        id: 'cooking', glyph: '🍳',
        name: t => t('miniGames.tpl.cooking', 'Cooking rush'),
        desc: t => t('miniGames.tpl.cookingDesc', 'Quick taps: tap, hold and stir fast before the food burns.'),
        build: t => oneStage('qte', t('miniGames.tpl.cooking', 'Cooking rush'), {
            gapMs: 400, onMiss: 'retryPrompt',
            prompts: [
                { id: gid('prompt'), kind: 'button', label: '🍳', xPct: 30, yPct: 55, windowMs: 1800 },
                { id: gid('prompt'), kind: 'button', label: '🔥', xPct: 55, yPct: 40, windowMs: 3000, action: 'hold', holdMs: 1200 },
                { id: gid('prompt'), kind: 'button', label: '🥄', xPct: 70, yPct: 60, windowMs: 3000, action: 'mash', mashCount: 6 },
                { id: gid('prompt'), kind: 'button', label: '🧂', xPct: 45, yPct: 65, windowMs: 1600 },
            ],
            instructions: t('miniGames.tpl.cookingDo', 'Cook fast! Tap, hold and stir.'),
        }),
    },
];
