import type { VNDiceStage, VNMatch3Stage, VNMiniGameConfig, VNMiniGameStage, VNQteStage, VNSpotDiffStage, VNTargetsStage } from '../types/miniGames';

export type StageLoss = 'miss' | 'roll' | 'moves';

export const movesAllowed = (stage: VNMiniGameStage): number =>
    stage.stageType === 'match3' ? Math.max(0, Math.round((stage as VNMatch3Stage).movesLimit ?? 0)) : 0;

export function stageLoss(stage: VNMiniGameStage): StageLoss | null {
    if (stage.stageType === 'qte') return (stage as VNQteStage).onMiss === 'fail' ? 'miss' : null;
    if (stage.stageType === 'dice') return (stage as VNDiceStage).oneRoll && (stage as VNDiceStage).goal !== 'roll' ? 'roll' : null;
    return movesAllowed(stage) > 0 ? 'moves' : null;
}

const gameIsTimed = (game: VNMiniGameConfig): boolean => !!game.timeLimitVariableId || (game.timeLimitSec ?? 0) > 0;

export const stageIsTimed = (game: VNMiniGameConfig, stage: VNMiniGameStage): boolean =>
    game.timePerStage && typeof stage.timeLimitSec === 'number' ? stage.timeLimitSec > 0 : gameIsTimed(game);

const gameHasTries = (game: VNMiniGameConfig): boolean => !!game.mistakeLimitVariableId || (game.mistakeLimit ?? 0) > 0;

export function stageCountsMistakes(stage: VNMiniGameStage): boolean {
    switch (stage.stageType) {
        case 'wipe': case 'paint': case 'sliding': case 'match3': return false;
        case 'dice': return (stage as VNDiceStage).goal !== 'roll';
        case 'hidden': case 'spotdiff': return !(stage as VNSpotDiffStage).freeMissTaps || !!(stage as VNSpotDiffStage).hotspots?.some(h => h.decoy);
        case 'targets': return (stage as VNTargetsStage).escapeIsMistake !== false || ((stage as VNTargetsStage).decoyPct ?? 0) > 0;
        default: return true;
    }
}

export function gameLosses(game: VNMiniGameConfig): { time: boolean; tries: boolean; stages: Set<StageLoss>; any: boolean } {
    const list = game.stages ?? [];
    const time = gameIsTimed(game) || list.some(stage => stageIsTimed(game, stage));
    const tries = gameHasTries(game);
    const stages = new Set(list.map(stageLoss).filter((loss): loss is StageLoss => !!loss));
    return { time, tries, stages, any: time || tries || stages.size > 0 };
}

const losingLetsOut = (game: VNMiniGameConfig): boolean => game.failMode !== 'retry' || (game.offerSkipAfterFails ?? 0) > 0;

export function stageEndsByItself(game: VNMiniGameConfig, stage: VNMiniGameStage): boolean {
    if (stage.stageType === 'dice' && (stage as VNDiceStage).goal === 'roll') return true;
    if (stage.stageType === 'paint' && stage.requireAllRegions === false) return true;
    return !!stageLoss(stage) && losingLetsOut(game);
}

export function noWayOut(game: VNMiniGameConfig): 'nothing' | 'tries' | 'retry' | 'never' | null {
    if (game.skippable) return null;
    const limited = (stage: VNMiniGameStage) => stageIsTimed(game, stage) || (gameHasTries(game) && stageCountsMistakes(stage));
    const stuck = (game.stages ?? []).filter(stage => !stageEndsByItself(game, stage) && !(limited(stage) && losingLetsOut(game)));
    if (!stuck.length) return null;
    if (!losingLetsOut(game)) return stuck.some(stage => limited(stage) || !!stageLoss(stage)) ? 'retry' : 'never';
    return gameHasTries(game) ? 'tries' : 'nothing';
}
