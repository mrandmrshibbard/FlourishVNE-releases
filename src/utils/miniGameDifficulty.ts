import { VNMiniGameStage } from '../types/miniGames';


export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

type Preset = Record<string, number | boolean | undefined>;
const PRESETS: Record<string, Record<Difficulty, Preset>> = {
    wipe: {
        easy: { winRevealPercent: 55, brushSize: 16 },
        normal: { winRevealPercent: 70, brushSize: 10 },
        hard: { winRevealPercent: 90, brushSize: 6 },
    },
    memory: {
        easy: { flipBackDelayMs: 1600, peekMs: 2000 },
        normal: { flipBackDelayMs: 900, peekMs: undefined },
        hard: { flipBackDelayMs: 500, peekMs: undefined },
    },
    hidden: {
        easy: { hintButton: true, hintCooldownSec: 5, showFindList: true },
        normal: { hintButton: undefined, showFindList: true },
        hard: { hintButton: undefined, showFindList: undefined },
    },
    sliding: {
        easy: { gridSize: 3, shuffleMoves: 30, showNumbers: true },
        normal: { gridSize: 3, shuffleMoves: 80, showNumbers: undefined },
        hard: { gridSize: 4, shuffleMoves: 150, showNumbers: undefined },
    },
    assemble: {
        easy: { snapTolerancePct: 14 },
        normal: { snapTolerancePct: 8 },
        hard: { snapTolerancePct: 4 },
    },
    meter: {
        easy: { zonePct: 30, sweepSec: 2 },
        normal: { zonePct: 20, sweepSec: 1.4 },
        hard: { zonePct: 12, sweepSec: 0.9 },
    },
    targets: {
        easy: { showMs: 2000, maxAtOnce: 1 },
        normal: { showMs: 1400, maxAtOnce: 2 },
        hard: { showMs: 900, maxAtOnce: 3 },
    },
    lockpick: {
        easy: { sweetSpotDeg: 30, breakSec: 2 },
        normal: { sweetSpotDeg: 18, breakSec: 1.2 },
        hard: { sweetSpotDeg: 10, breakSec: 0.7 },
    },
    qte: {
        easy: { gapMs: 600, targetSizePct: 130, windowMs: 2400 },
        normal: { gapMs: 400, targetSizePct: undefined, windowMs: 1500 },
        hard: { gapMs: 250, targetSizePct: 80, windowMs: 900 },
    },
};

const DEFAULTS: Record<string, number | boolean> = {
    winRevealPercent: 70, brushSize: 10, flipBackDelayMs: 900, peekMs: 0, hintButton: false, hintCooldownSec: 10,
    showFindList: false, gridSize: 3, shuffleMoves: 80, showNumbers: false, snapTolerancePct: 8, gapMs: 400,
    targetSizePct: 100, windowMs: 1500, zonePct: 20, sweepSec: 1.4, showMs: 1400, maxAtOnce: 2, sweetSpotDeg: 18, breakSec: 1.2,
};
const effective = (key: string, v: unknown) => (v === undefined || v === null ? DEFAULTS[key] : typeof DEFAULTS[key] === 'boolean' ? !!v : v);

const promptNeedMs = (p: any): number => p.action === 'hold' ? Math.max(200, p.holdMs ?? 1000)
    : p.action === 'mash' ? Math.max(2, Math.round(p.mashCount ?? 5)) * 150 : 0;

function promptTimes(stage: VNMiniGameStage, windowMs: number): number[] {
    const needs: number[] = ((stage as any).prompts || []).map(promptNeedMs);
    const atOnce = Math.max(1, Math.min(4, Math.round((stage as any).targetsAtOnce ?? 1)));
    return needs.map((need, i) => {
        if (!need) return windowMs;
        const first = i - i % atOnce;
        const others = (stage as any).randomOrder ? needs.filter((_, n) => n !== i).sort((a, b) => b - a).slice(0, atOnce - 1)
            : needs.filter((_, n) => n !== i && n >= first && n < first + atOnce);
        return Math.max(windowMs, 500 + others.reduce((sum, ms) => sum + ms, need));
    });
}

export function difficultyFromValue(value: unknown): Difficulty | null {
    const s = String(value ?? '').trim().toLowerCase();
    if (s === 'easy' || s === '1') return 'easy';
    if (s === 'normal' || s === '2') return 'normal';
    if (s === 'hard' || s === '3') return 'hard';
    return null;
}

export const hasDifficulty = (stage: VNMiniGameStage | null | undefined) => !!stage && !!PRESETS[stage.stageType];

export function difficultyPatch(stage: VNMiniGameStage, level: Difficulty): Record<string, unknown> {
    const preset = PRESETS[stage.stageType]?.[level];
    if (!preset) return {};
    const { windowMs, ...rest } = preset;
    const patch: Record<string, unknown> = { ...rest };
    if (stage.stageType === 'qte' && typeof windowMs === 'number') {
        const times = promptTimes(stage, windowMs);
        patch.prompts = ((stage as any).prompts || []).map((p: any, i: number) => ({ ...p, windowMs: times[i] }));
    }
    return patch;
}

const LESS_IS_EASIER = new Set(['winRevealPercent', 'hintCooldownSec', 'gridSize', 'shuffleMoves', 'maxAtOnce']);
const gentler = (key: string, easy: number, own: unknown): number => {
    const mine = effective(key, own);
    return typeof mine === 'number' && Number.isFinite(mine) ? (LESS_IS_EASIER.has(key) ? Math.min : Math.max)(easy, mine) : easy;
};

export function stageAtLevel(stage: VNMiniGameStage, level: Difficulty): VNMiniGameStage {
    const patch: any = difficultyPatch(stage, level);
    if (level === 'easy') {
        for (const key of Object.keys(patch)) if (typeof patch[key] === 'number') patch[key] = gentler(key, patch[key], (stage as any)[key]);
        if (patch.prompts) patch.prompts = patch.prompts.map((p: any, i: number) => ({ ...p, windowMs: gentler('windowMs', p.windowMs, (stage as any).prompts[i].windowMs) }));
    }
    return { ...stage, ...patch };
}

export function matchDifficulty(stage: VNMiniGameStage | null | undefined): Difficulty | null {
    if (!stage) return null;
    const levels = PRESETS[stage.stageType];
    if (!levels) return null;
    for (const level of DIFFICULTIES) {
        const preset = levels[level];
        const ok = Object.entries(preset).every(([key, want]) => {
            if (key === 'windowMs') {
                const times = promptTimes(stage, want as number);
                return ((stage as any).prompts || []).every((p: any, i: number) => effective(key, p.windowMs) === times[i]);
            }
            if (key === 'hintCooldownSec' && !(stage as any).hintButton) return true;
            return effective(key, (stage as any)[key]) === effective(key, want);
        });
        if (ok) return level;
    }
    return null;
}
