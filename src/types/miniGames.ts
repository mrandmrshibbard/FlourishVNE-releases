import { VNID } from './';
import { VNUIAction, VNCondition } from './shared';


export type VNMiniGameStageType = 'wipe' | 'assemble' | 'paint' | 'memory' | 'hidden' | 'sliding' | 'qte' | 'meter' | 'codelock' | 'quiz' | 'spotdiff' | 'targets' | 'cards21' | 'rps' | 'match3' | 'dice' | 'lockpick';

export interface VNArtPalette {
    id: VNID;
    name: string;
    colors: string[];
}

export interface VNMiniGameStageBase {
    id: VNID;
    stageType: VNMiniGameStageType;
    instructions?: string;
    stageWinSfxId?: VNID | null;
    cursorImageId?: VNID | null;
    cursorSizePct?: number;
    cutscene?: VNMiniGameCutscene;
    hitFeedback?: VNMiniGameMessage;
    missFeedback?: VNMiniGameMessage;
    timeLimitSec?: number;
    conditions?: VNCondition[];
    clearActions?: VNUIAction[];
    hintButton?: boolean;
    hintLabel?: string;
    hintCooldownSec?: number;
}

export interface VNMiniGameCutscene {
    text?: string;
    imageId?: VNID | null;
    characterId?: VNID | null;
    expressionId?: VNID | null;
    backgroundColor?: string;
    durationMs?: number;
}

export interface VNWipeStage extends VNMiniGameStageBase {
    stageType: 'wipe';
    revealImageId?: VNID | null;
    coverType?: 'color' | 'image' | 'frost';
    coverColor?: string;
    coverImageId?: VNID | null;
    coverMaskImageId?: VNID | null;
    brushStyle?: 'softRound' | 'hardRound' | 'scratch' | 'sponge' | 'custom';
    brushSize?: number;
    customBrushImageId?: VNID | null;
    winRevealPercent?: number;
    autoClearOnWin?: boolean;
}

export interface VNMemoryStage extends VNMiniGameStageBase {
    stageType: 'memory';
    faces: {
        id: VNID; imageId: VNID | null; label?: string;
         matchActions?: VNUIAction[];
        pairImageId?: VNID | null; pairLabel?: string;
    }[];
    faceCount?: number;
    peekMs?: number;
    cardBackImageId?: VNID | null;
    cols?: number;
    flipBackDelayMs?: number;
    matchSfxId?: VNID | null;
    cardShape?: 'tall' | 'square' | 'wide';
    cardSizePct?: number;
    cardBackColor?: string;
    cardFaceColor?: string;
    cardTextColor?: string;
}

export interface VNHiddenObjectStage extends VNMiniGameStageBase {
    stageType: 'hidden';
    sceneImageId: VNID | null;
    hotspots: { id: VNID; name?: string; shape: 'circle' | 'rect'; x: number; y: number; w: number; h: number; foundImageId?: VNID | null;  foundActions?: VNUIAction[];
         decoy?: boolean;
         listImageId?: VNID | null }[];
    freeMissTaps?: boolean;
    showFoundMarkers?: boolean;
    showCounter?: boolean;
    hintButton?: boolean;
    hintLabel?: string;
    hintCooldownSec?: number;
    showFindList?: boolean;
    findCount?: number;
    starter?: boolean;
    foundColor?: string;
    hintColor?: string;
    missColor?: string;
    labelColor?: string;
    labelTextColor?: string;
}

export interface VNSlidingStage extends VNMiniGameStageBase {
    stageType: 'sliding';
    imageId: VNID | null;
    gridSize?: 3 | 4 | 5;
    showNumbers?: boolean;
    showReference?: boolean;
    shuffleMoves?: number;
    starter?: boolean;
}

export interface VNAssembleColoring {
    enabled?: boolean;
    freeOrder?: boolean;
    palettes?: { id: VNID; name: string; colors: string[] }[];
    paletteIds?: VNID[];
    tintMode?: 'multiply' | 'replace';
    requireAllColored?: boolean;
    allowBrush?: boolean;
    brushSizePct?: number;
}

export interface VNAssembleStage extends VNMiniGameStageBase {
    stageType: 'assemble';
    baseImageId?: VNID | null;
    sourceMode?: 'pieces' | 'slice';
    pieces?: { id: VNID; name?: string; imageId: VNID | null; target: { x: number; y: number; w: number; h: number }; showGhost?: boolean; colorSlot?: string }[];
    sliceImageId?: VNID | null;
    sliceCols?: number;
    sliceRows?: number;
    snapTolerancePct?: number;
    trayPosition?: 'bottom' | 'right';
    coloring?: VNAssembleColoring;
    starter?: boolean;
}

export interface VNPaintStage extends VNMiniGameStageBase {
    stageType: 'paint';
    baseImageId: VNID | null;
    regions: { id: VNID; name?: string; maskImageId?: VNID | null; shape?: 'rect' | 'ellipse'; x?: number; y?: number; w?: number; h?: number; colorSlot?: string }[];
    palettes: { id: VNID; name: string; colors: string[] }[];
    paletteIds?: VNID[];
    tintMode?: 'multiply' | 'replace';
    requireAllRegions?: boolean;
    allowBrush?: boolean;
    brushSizePct?: number;
}

export interface VNQteStage extends VNMiniGameStageBase {
    stageType: 'qte';
    prompts: {
        id: VNID; kind: 'key' | 'button'; key?: string; label?: string; imageId?: VNID | null;
        windowMs?: number; xPct?: number; yPct?: number;
        hitExpressionId?: VNID | null;
        missExpressionId?: VNID | null;
        hitFeedback?: VNMiniGameMessage;
        missFeedback?: VNMiniGameMessage;
        bgImageId?: VNID | null;
        action?: 'tap' | 'hold' | 'mash';
        holdMs?: number;
        mashCount?: number;
    }[];
    gapMs?: number;
    onMiss?: 'retry' | 'retryPrompt' | 'fail';
    showProgressPips?: boolean;
    randomOrder?: boolean;
    randomPositions?: boolean;
    randomKeys?: 'arrows' | 'wasd' | 'letters' | 'numbers';
    targetsAtOnce?: number;
    drift?: boolean;
    hideMissCue?: boolean;
    targetSizePct?: number;
    targetShape?: 'circle' | 'rounded' | 'square';
    targetColor?: string;
    targetEdgeColor?: string;
    ringColor?: string;
    ringWarnColor?: string;
}

export interface VNMeterStage extends VNMiniGameStageBase {
    stageType: 'meter';
    sweepSec?: number;
    zonePct?: number;
    hitsNeeded?: number;
    moveZone?: boolean;
    shrinkPct?: number;
    speedUpPct?: number;
    missResets?: boolean;
    icon?: string;
    barColor?: string;
    zoneColor?: string;
    needleColor?: string;
}

export interface VNCodeLockStage extends VNMiniGameStageBase {
    stageType: 'codelock';
    code?: string;
    codeVariableId?: VNID | null;
    clue?: string;
    autoCheck?: boolean;
    keyColor?: string;
    displayColor?: string;
}
export interface VNQuizStage extends VNMiniGameStageBase {
    stageType: 'quiz';
    questions: { id: VNID; text: string; imageId?: VNID | null; answers: { id: VNID; text: string; correct?: boolean }[] }[];
    shuffleAnswers?: boolean;
    shuffleQuestions?: boolean;
    questionCount?: number;
    wrongMovesOn?: boolean;
    answerColor?: string;
}
export interface VNSpotDiffStage extends VNMiniGameStageBase {
    stageType: 'spotdiff';
    leftImageId: VNID | null;
    rightImageId: VNID | null;
    starter?: boolean;
    hotspots: VNHiddenObjectStage['hotspots'];
    showCounter?: boolean;
    freeMissTaps?: boolean;
    foundColor?: string;
}
export interface VNTargetsStage extends VNMiniGameStageBase {
    stageType: 'targets';
    hitsNeeded?: number;
    showMs?: number;
    maxAtOnce?: number;
    spawnMs?: number;
    targetSizePct?: number;
    targetEmoji?: string;
    targetImageId?: VNID | null;
    decoyPct?: number;
    decoyEmoji?: string;
    decoyImageId?: VNID | null;
    escapeIsMistake?: boolean;
}
export interface VNBlackjackStage extends VNMiniGameStageBase {
    stageType: 'cards21';
    roundsToWin?: number;
    standOn?: number;
    hitLabel?: string;
    standLabel?: string;
    dealerLabel?: string;
    youLabel?: string;
    tableColor?: string;
    cardBackColor?: string;
}
export interface VNRpsStage extends VNMiniGameStageBase {
    stageType: 'rps';
    winsNeeded?: number;
    rockImageId?: VNID | null;
    paperImageId?: VNID | null;
    scissorsImageId?: VNID | null;
    buttonColor?: string;
}
export interface VNMatch3Stage extends VNMiniGameStageBase {
    stageType: 'match3';
    size?: number;
    tiles: { id: VNID; label?: string; imageId?: VNID | null }[];
    goal?: number;
    movesLimit?: number;
    boardColor?: string;
}

export type VNMiniGameStage =
    | VNWipeStage | VNMemoryStage | VNHiddenObjectStage | VNSlidingStage
    | VNAssembleStage | VNPaintStage | VNQteStage | VNMeterStage
    | VNCodeLockStage | VNQuizStage | VNSpotDiffStage | VNTargetsStage | VNBlackjackStage | VNRpsStage | VNMatch3Stage
    | VNDiceStage | VNLockpickStage;

export interface VNDiceStage extends VNMiniGameStageBase {
    stageType: 'dice';
    diceCount?: number;
    diceSides?: number;
    diceBonus?: number;
    goal?: 'total' | 'beat' | 'roll';
    target?: number;
    oneRoll?: boolean;
    resultVariableId?: VNID | null;
    autoRoll?: boolean;
    rollLabel?: string;
    youLabel?: string;
    opponentLabel?: string;
    diceColor?: string;
    pipColor?: string;
}
export interface VNLockpickStage extends VNMiniGameStageBase {
    stageType: 'lockpick';
    sweetSpotDeg?: number;
    nearDeg?: number;
    breakSec?: number;
    locksNeeded?: number;
    turnSpeed?: number;
    turnLabel?: string;
    plateColor?: string;
    coreColor?: string;
    pickColor?: string;
    plateImageId?: VNID | null;
    pickImageId?: VNID | null;
    openSfxId?: VNID | null;
    strainSfxId?: VNID | null;
    breakSfxId?: VNID | null;
}

export interface VNMiniGameMessage {
    enabled?: boolean;
    text?: string;
    imageId?: VNID | null;
    fontFamily?: string;
    fontSize?: number;
    color?: string;
    bold?: boolean;
    italic?: boolean;
    panelColor?: string;
    durationMs?: number;
    animation?: 'pop' | 'fade' | 'none';
    dimBackground?: boolean;
}

export type VNUiPaletteTarget =
    | 'dialogueBg' | 'dialogueBorder' | 'dialogueText' | 'dialogueName'
    | 'choiceBg' | 'choiceBorder' | 'choiceText';

export interface VNPaletteToUiEntry {
    slot: string;
    target: VNUiPaletteTarget;
}

export interface VNMiniGameCharacter {
    characterId: VNID;
    x?: number; y?: number; size?: number;
    flipX?: boolean;
    idleExpressionId?: VNID | null;
    hitExpressionId?: VNID | null;
    missExpressionId?: VNID | null;
    winExpressionId?: VNID | null;
    failExpressionId?: VNID | null;
    reactMs?: number;
}

export interface VNMiniGameScore {
    hitsVariableId?: VNID | null;
    missesVariableId?: VNID | null;
    accuracyVariableId?: VNID | null;
    timeLeftVariableId?: VNID | null;
    stagesClearedVariableId?: VNID | null;
    tiers?: { id: VNID; name: string; minAccuracy: number; actions: VNUIAction[]; message?: VNMiniGameMessage }[];
}

export interface VNMiniGameConfig {
    id: VNID;
    name: string;
    title?: string;
    instructions?: string;
    introText?: string;
    backgroundColor?: string;
    backgroundImage?: VNID | null;
    fontFamily?: string;
    playOnScene?: boolean;
    previewBackgroundId?: VNID | null;
    stages: VNMiniGameStage[];
    character?: VNMiniGameCharacter;
    score?: VNMiniGameScore;
    winActions: VNUIAction[];
    paletteToUi?: VNPaletteToUiEntry[];
    winMessage?: VNMiniGameMessage;
    skippable?: boolean;
    skipLabel?: string;
    offerSkipAfterFails?: number;
    playerAssist?: boolean;
    skipActions?: VNUIAction[];
    timeLimitSec?: number;
    timePerStage?: boolean;
    timeLimitVariableId?: VNID | null;
    mistakeLimitVariableId?: VNID | null;
    difficultyVariableId?: VNID | null;
    showTimer?: boolean;
    mistakeLimit?: number;
    showMistakes?: boolean;
    mistakesPerStage?: boolean;
    failMode?: 'end' | 'retry';
    retryScope?: 'game' | 'stage';
    failActions?: VNUIAction[];
    failMessage?: VNMiniGameMessage;
    winSfxId?: VNID | null;
    failSfxId?: VNID | null;
    interactSfxId?: VNID | null;
}
