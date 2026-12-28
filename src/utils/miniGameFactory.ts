import { VNMiniGameConfig, VNMiniGameStage, VNMiniGameStageType } from '../types/miniGames';
import { STARTER_HIDDEN_SPOTS, STARTER_DIFF_SPOTS } from '../components/live-preview/minigames/starterArt';


const gid = (p: string) => `${p}-${Math.random().toString(36).substring(2, 9)}`;

export function createDefaultStage(type: VNMiniGameStageType): VNMiniGameStage {
    const base = { id: gid('mgstage'), stageType: type } as any;
    switch (type) {
        case 'wipe':
            return { ...base, coverType: 'color', coverColor: '#9ca3af', brushStyle: 'softRound', brushSize: 10, winRevealPercent: 70, autoClearOnWin: true };
        case 'memory':
            return { ...base, faces: ['🍎', '🌙', '🎈'].map(label => ({ id: gid('face'), imageId: null, label })), flipBackDelayMs: 900 };
        case 'hidden':
            return { ...base, sceneImageId: null, starter: true, showFindList: true, hotspots: STARTER_HIDDEN_SPOTS.map(h => ({ id: gid('spot'), ...h })) };
        case 'sliding':
            return { ...base, imageId: null, starter: true, gridSize: 3, showReference: true, shuffleMoves: 80 };
        case 'assemble':
            return { ...base, sourceMode: 'slice', sliceImageId: null, starter: true, sliceCols: 3, sliceRows: 3, snapTolerancePct: 8, trayPosition: 'bottom' };
        case 'paint':
            return {
                ...base, baseImageId: null, tintMode: 'replace', requireAllRegions: true,
                regions: [
                    { id: gid('region'), name: '☀️', shape: 'ellipse', x: 76, y: 8, w: 14, h: 24 },
                    { id: gid('region'), name: '🏠', shape: 'rect', x: 18, y: 40, w: 28, h: 35 },
                    { id: gid('region'), name: '🌳', shape: 'ellipse', x: 56, y: 28, w: 18, h: 30 },
                    { id: gid('region'), name: '🪵', shape: 'rect', x: 63.5, y: 58, w: 3, h: 17 },
                    { id: gid('region'), name: '🌱', shape: 'rect', x: 0, y: 75, w: 100, h: 25 },
                ],
                palettes: [{ id: gid('palette'), name: '🎨', colors: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa', '#8b5a3c', '#f9fafb'] }],
            };
        case 'meter':
            return { ...base, sweepSec: 1.4, zonePct: 20, hitsNeeded: 3 };
        case 'codelock':
            return { ...base, code: '1234', clue: '🔑 1 · 2 · 3 · 4' };
        case 'quiz':
            return {
                ...base, shuffleAnswers: true,
                questions: [
                    { id: gid('q'), text: '1 + 1 = ?', answers: [{ id: gid('a'), text: '1' }, { id: gid('a'), text: '2', correct: true }, { id: gid('a'), text: '3' }] },
                    { id: gid('q'), text: '3 × 3 = ?', answers: [{ id: gid('a'), text: '6' }, { id: gid('a'), text: '9', correct: true }, { id: gid('a'), text: '12' }] },
                ],
            };
        case 'spotdiff':
            return { ...base, leftImageId: null, rightImageId: null, starter: true, hotspots: STARTER_DIFF_SPOTS.map(h => ({ id: gid('spot'), ...h })) };
        case 'targets':
            return { ...base, hitsNeeded: 10, showMs: 1400, maxAtOnce: 2 };
        case 'cards21':
            return { ...base, roundsToWin: 1, standOn: 17 };
        case 'rps':
            return { ...base, winsNeeded: 2 };
        case 'dice':
            return { ...base, diceCount: 2, diceSides: 6, goal: 'total', target: 7 };
        case 'lockpick':
            return { ...base, sweetSpotDeg: 18, breakSec: 1.2 };
        case 'match3':
            return { ...base, size: 6, goal: 30, tiles: ['🍎', '🍋', '🍇', '🍓', '🫐'].map(label => ({ id: gid('tile'), label })) };
        case 'qte':
        default:
            return {
                ...base, gapMs: 400, onMiss: 'retry', showProgressPips: true,
                prompts: [
                    { id: gid('prompt'), kind: 'button', label: '⭐', xPct: 30, yPct: 60, windowMs: 1500 },
                    { id: gid('prompt'), kind: 'button', label: '💥', xPct: 55, yPct: 35, windowMs: 1500 },
                    { id: gid('prompt'), kind: 'button', label: '🎯', xPct: 75, yPct: 62, windowMs: 1500 },
                ],
            };
    }
}

export function createDefaultMiniGame(type: VNMiniGameStageType, name: string): VNMiniGameConfig {
    return { id: gid('vnmg'), name, stages: [createDefaultStage(type)], winActions: [] };
}
