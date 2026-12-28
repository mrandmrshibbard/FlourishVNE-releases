import { VNID } from '.';
import type { ActionDialogueContent } from '../features/dialogue-actions/contracts';
import type { CharacterShowContent, CharacterHideContent } from '../features/character-actions/contracts';
import type { TimerDisplayFields } from '../features/timers/timerDisplay';
import { VNSetVariableOperator } from '../features/variables/types';

export type VNTextAlign = 'left' | 'center' | 'right';
export type VNVAlign = 'top' | 'middle' | 'bottom';

export type VNParallaxMode = 'off' | 'mouse' | 'camera' | 'both';
export interface VNParallaxSettings {
    mode?: VNParallaxMode;
    intensity?: number;
}

export interface VNLookAroundSettings {
    enabled?: boolean;
    axis?: 'horizontal' | 'vertical' | 'both';
    input?: 'edge' | 'pointer' | 'drag';
    zoom?: number;
    speed?: number;
    smoothing?: number;
    startX?: number;
    startY?: number;
}

export type VNConditionOperator =
    | '==' | '!=' | '>' | '<' | '>=' | '<=' | 'is true' | 'is false' | 'contains' | 'startsWith'
    | 'inBand' | 'atLeastBand' | 'belowBand';

export interface VNCondition {
    group?: VNCondition[];
    variableId: VNID;
    operator: VNConditionOperator;
    value?: string | number | boolean;
    connector?: 'and' | 'or';
    compareVariableId?: VNID;
}

export interface VNCalcOperand {
    source: 'number' | 'variable';
    value?: number;
    variableId?: VNID;
}

export type VNCalcOp = 'add' | 'subtract' | 'multiply' | 'divide' | 'percentOf';

export interface VNCalcStep extends VNCalcOperand {
    op: VNCalcOp;
}

export interface VNValueCalc {
    first: VNCalcOperand;
    steps: VNCalcStep[];
    round?: 'none' | 'nearest' | 'down' | 'up';
}

export enum UIActionType {
    ShowCharacter = 'ShowCharacter',
    HideCharacter = 'HideCharacter',
    DisplayDialogue = 'DisplayDialogue',
    RunActionList = 'RunActionList',
    ChangeBackground = 'ChangeBackground',
    ShowImage = 'ShowImage',
    None = 'None',
    StartNewGame = 'StartNewGame',
    GoToScreen = 'GoToScreen',
    LoadGame = 'LoadGame',
    SaveGame = 'SaveGame',
    DeleteSave = 'DeleteSave',
    ShowPhone = 'ShowPhone',
    HidePhone = 'HidePhone',
    ShowPhoneText = 'ShowPhoneText',
    HidePhoneText = 'HidePhoneText',
    ShowPhoneHistory = 'ShowPhoneHistory',
    ShowPhoneContacts = 'ShowPhoneContacts',
    OpenPhoneApp = 'OpenPhoneApp',
    ShowMap = 'ShowMap',
    ShowMiniGame = 'ShowMiniGame',
    ReturnToGame = 'ReturnToGame',
    ReturnToPreviousScreen = 'ReturnToPreviousScreen',
    QuitToTitle = 'QuitToTitle',
    ExitGame = 'ExitGame',
    JumpToScene = 'JumpToScene',
    JumpToLabel = 'JumpToLabel',
    SetVariable = 'SetVariable',
    ResetVariable = 'ResetVariable',
    PlaySound = 'PlaySound',
    PlayMusic = 'PlayMusic',
    StopMusic = 'StopMusic',
    ChangeMusic = 'ChangeMusic',
    StopSound = 'StopSound',
    PlayVideo = 'PlayVideo',
    SaveSlotsNextPage = 'SaveSlotsNextPage',
    SaveSlotsPrevPage = 'SaveSlotsPrevPage',
    ShowSpotlight = 'ShowSpotlight',
    HideSpotlight = 'HideSpotlight',
    ShowFlashlight = 'ShowFlashlight',
    HideFlashlight = 'HideFlashlight',
    RemoveFlashlight = 'RemoveFlashlight',
    CycleLayerAsset = 'CycleLayerAsset',
    ToggleScreen = 'ToggleScreen',
    OpenURL = 'OpenURL',
    PlayAnimation = 'PlayAnimation',
    ChangePose = 'ChangePose',
    ChangeCharacter = 'ChangeCharacter',
    PlayCharacterAnimation = 'PlayCharacterAnimation',
    CharacterMovement = 'CharacterMovement',
    ChangeMovementSpeed = 'ChangeMovementSpeed',
    ChangeAnimationSpeed = 'ChangeAnimationSpeed',
    PickUp = 'PickUp',
    PutDown = 'PutDown',
    ChangeImage = 'ChangeImage',
    ShowElement = 'ShowElement',
    HideElement = 'HideElement',
    HideImage = 'HideImage',
    CloseScreen = 'CloseScreen',
    SetFullscreen = 'SetFullscreen',
    SetLanguage = 'SetLanguage',
    OpenLanguageScreen = 'OpenLanguageScreen',
    HideTextBox = 'HideTextBox',
    QuickSave = 'QuickSave',
    QuickLoad = 'QuickLoad',
    ContinueGame = 'ContinueGame',
    ShowLog = 'ShowLog',
    ToggleAutoAdvance = 'ToggleAutoAdvance',
    ToggleSkip = 'ToggleSkip',
    SkipBackward = 'SkipBackward',
    OpenPauseMenu = 'OpenPauseMenu',
    CallCommonEvent = 'CallCommonEvent',
    GiveItem = 'GiveItem',
    UseItem = 'UseItem',
    DestroyItem = 'DestroyItem',
    UseSelectedItem = 'UseSelectedItem',
    CarryItem = 'CarryItem',
    RestockCollection = 'RestockCollection',
    BuyItem = 'BuyItem',
    SellItem = 'SellItem',
    BuySelectedItem = 'BuySelectedItem',
    SellSelectedItem = 'SellSelectedItem',
    StartTimer = 'StartTimer',
    StopTimer = 'StopTimer',
    SetTimeOfDay = 'SetTimeOfDay',
    UnlockAchievement = 'UnlockAchievement',
    ClearUiPalette = 'ClearUiPalette',
}

export interface VNLiveEffect {
    type: 'shake' | 'pop' | 'bounce' | 'wobble' | 'spin' | 'glitch' | 'flicker' | 'glow';
    duration?: number;
    intensity?: number;
    color?: string;
}

export type VNTextScrollMode = 'clip' | 'player' | 'crawl';

export interface VNTextScroll {
    mode: VNTextScrollMode;
    fadeTop?: number;
    fadeBottom?: number;
    speed?: number;
    loop?: boolean;
    holdAtEnd?: boolean;
    startDelayMs?: number;
    scrollbar?: 'hidden' | 'auto';
}

export interface BaseUIAction {
    type: UIActionType;
    conditions?: VNCondition[];
}
export interface RunActionListAction extends BaseUIAction {
    type: UIActionType.RunActionList; id: VNID; execution: 'ordered-v1'; actions: VNUIAction[];
}
export interface ShowCharacterAction extends BaseUIAction, CharacterShowContent {
    type: UIActionType.ShowCharacter; id: VNID; version: 1; destination: 'scene';
    waitForTransition?: boolean;
}
export interface HideCharacterAction extends BaseUIAction, CharacterHideContent {
    type: UIActionType.HideCharacter; id: VNID; version: 1; destination: 'scene';
    waitForTransition?: boolean;
}
export interface DisplayDialogueAction extends BaseUIAction, ActionDialogueContent {
    type: UIActionType.DisplayDialogue;
    id: VNID;
}
export interface ChangeBackgroundAction extends BaseUIAction {
    type: UIActionType.ChangeBackground; destination: 'owner' | 'scene' | 'screen'; screenId?: VNID;
    backgroundId?: VNID; color?: string; transition?: 'instant' | 'fade'; duration?: number;
    waitForTransition?: boolean; replaceLayers?: boolean; resetCamera?: boolean;
    reset?: boolean; videoId?: VNID; objectFit?: 'cover' | 'contain' | 'fill'; layer?: number;
    loop?: boolean; trimStart?: number; trimEnd?: number;
}
export interface ShowImageAction extends BaseUIAction {
    type: UIActionType.ShowImage; visualId: VNID; destination: 'owner' | 'scene' | 'screen'; screenId?: VNID;
    transition?: 'instant' | 'fade'; duration?: number; waitForTransition?: boolean;
}
export interface GoToScreenAction extends BaseUIAction { type: UIActionType.GoToScreen; targetScreenId: VNID; }
export interface JumpToSceneAction extends BaseUIAction { type: UIActionType.JumpToScene; targetSceneId: VNID; transition?: string; sameScene?: 'restart' | 'carryOn' | 'clear'; }
export interface JumpToLabelAction extends BaseUIAction { type: UIActionType.JumpToLabel; targetLabel: string; transition?: string; }
export interface SetVariableAction extends BaseUIAction { type: UIActionType.SetVariable; variableId: VNID; operator: VNSetVariableOperator; value: string | number | boolean; randomMin?: number; randomMax?: number; randomMode?: 'integer' | 'continuous' | 'dice'; diceCount?: number; diceSides?: number; diceBonus?: number; calculationFallback?: 'retain' | 'value'; valueSource?: 'variable' | 'calc'; valueVariableId?: VNID; calc?: VNValueCalc; }
export const RESET_ALL_VARIABLES = '__ALL_VARIABLES__' as VNID;
export interface ResetVariableAction extends BaseUIAction { type: UIActionType.ResetVariable; variableId: VNID; }
export interface PlaySoundAction extends BaseUIAction { type: UIActionType.PlaySound; audioId: VNID; volume?: number; loop?: boolean; audioAdjust?: import('../features/scene/types').VNAudioAdjust; }
export interface PlayMusicAction extends BaseUIAction { type: UIActionType.PlayMusic; audioId: VNID; volume?: number; loop?: boolean; fadeDuration?: number; audioAdjust?: import('../features/scene/types').VNAudioAdjust; }
export interface StopMusicAction extends BaseUIAction { type: UIActionType.StopMusic; fadeDuration?: number; }
export interface ChangeMusicAction extends BaseUIAction { type: UIActionType.ChangeMusic; speed?: number; keepPitch?: boolean; backwards?: boolean; glide?: number; }
export interface StopSoundAction extends BaseUIAction { type: UIActionType.StopSound; audioId?: VNID | null; fadeDuration?: number; }
export interface PlayVideoAction extends BaseUIAction {
    visualId?: VNID; destination?: 'owner' | 'scene' | 'screen'; transition?: 'instant' | 'fade'; duration?: number; waitForTransition?: boolean;
    type: UIActionType.PlayVideo; videoId: VNID | null; loop?: boolean; blockInput?: boolean; onEndActions?: VNUIAction[];
    objectFit?: 'cover' | 'contain' | 'fill' | 'custom';
    x?: number; y?: number; width?: number; height?: number;
    opacity?: number;
    placement?: 'overlay' | 'screen' | 'scene';
    screenId?: VNID | null;
    layer?: number;
}
export interface SaveSlotsPageAction extends BaseUIAction { type: UIActionType.SaveSlotsNextPage | UIActionType.SaveSlotsPrevPage; targetElementId?: VNID | null; }
export interface ShowSpotlightAction extends BaseUIAction { type: UIActionType.ShowSpotlight; spotlightId?: string; sourceX?: number; sourceY?: number; aimAngle?: number; intensity?: number; beamWidth?: number; sourceWidth?: number; height?: number; falloff?: number; color?: string; followMouse?: boolean; swivelMax?: number; toggleKey?: string; affectsDialogue?: boolean; sfxId?: VNID | null; }
export interface HideSpotlightAction extends BaseUIAction { type: UIActionType.HideSpotlight; spotlightId?: string; }
export interface ShowFlashlightAction extends BaseUIAction { type: UIActionType.ShowFlashlight; radius?: number; softness?: number; darkness?: number; color?: string; toggleKey?: string; affectsDialogue?: boolean; sfxId?: VNID | null; }
export interface HideFlashlightAction extends BaseUIAction { type: UIActionType.HideFlashlight; }
export interface RemoveFlashlightAction extends BaseUIAction { type: UIActionType.RemoveFlashlight; }
export interface LoadGameAction extends BaseUIAction { type: UIActionType.LoadGame; slotNumber: number; }
export interface SaveGameAction extends BaseUIAction { type: UIActionType.SaveGame; slotNumber: number; fromSaveScreen?: boolean; }
export interface DeleteSaveAction extends BaseUIAction { type: UIActionType.DeleteSave; slotNumber: number; }
export interface ShowPhoneAction extends BaseUIAction { type: UIActionType.ShowPhone; }
export interface HidePhoneAction extends BaseUIAction { type: UIActionType.HidePhone; }
export interface ShowPhoneTextAction extends BaseUIAction { type: UIActionType.ShowPhoneText; }
export interface HidePhoneTextAction extends BaseUIAction { type: UIActionType.HidePhoneText; }
export interface ShowPhoneHistoryAction extends BaseUIAction { type: UIActionType.ShowPhoneHistory; }
export interface ShowPhoneContactsAction extends BaseUIAction { type: UIActionType.ShowPhoneContacts; }
export interface OpenPhoneAppAction extends BaseUIAction { type: UIActionType.OpenPhoneApp; appId: string; }
export interface ShowMapAction extends BaseUIAction { type: UIActionType.ShowMap; mapId: VNID; }
export interface ShowMiniGameAction extends BaseUIAction { type: UIActionType.ShowMiniGame; gameId: VNID; }
export interface CycleLayerAssetAction extends BaseUIAction { type: UIActionType.CycleLayerAsset; characterId: VNID; layerId: VNID; variableId: VNID; direction: 'next' | 'prev'; }
export interface ToggleScreenAction extends BaseUIAction { type: UIActionType.ToggleScreen; targetScreenId: VNID; }
export interface OpenURLAction extends BaseUIAction { type: UIActionType.OpenURL; url: string; newTab?: boolean; }
export interface CloseScreenAction extends BaseUIAction {
    type: UIActionType.CloseScreen;
    targetScreenId?: VNID;
}
export interface SetFullscreenAction extends BaseUIAction {
    type: UIActionType.SetFullscreen;
    mode?: 'toggle' | 'on' | 'off';
}
export interface SetLanguageAction extends BaseUIAction {
    type: UIActionType.SetLanguage;
    languageCode: string;
    fromSelection?: boolean;
}
export interface PlayAnimationAction extends BaseUIAction { type: UIActionType.PlayAnimation; targetElementId: VNID; animation: string; duration?: number; }
export interface ChangeImageAction extends BaseUIAction { type: UIActionType.ChangeImage; targetElementId: VNID; newImageId: VNID; }
export interface ChangePoseAction extends BaseUIAction { type: UIActionType.ChangePose; characterId: VNID; poseId?: VNID | null; transition?: string | null; duration?: number; }
export interface ChangeCharacterAction extends BaseUIAction { type: UIActionType.ChangeCharacter; fromCharacterId: VNID; toCharacterId: VNID; expressionId?: VNID | null; poseId?: VNID | null; }
export interface PlayCharacterAnimationAction extends BaseUIAction { type: UIActionType.PlayCharacterAnimation; characterId: VNID; animationId?: VNID | null;  holdStill?: boolean;
     waitUntilEnds?: boolean; }
export interface CharacterMovementAction extends BaseUIAction { type: UIActionType.CharacterMovement; characterId: VNID; moving?: 'stop' | 'start'; }
export interface ChangeAnimationSpeedAction extends BaseUIAction { type: UIActionType.ChangeAnimationSpeed; characterId: VNID; characterSource?: 'fixed' | 'player'; how?: 'faster' | 'slower' | 'set' | 'normal'; amount?: number; seconds?: number;  animationId?: VNID; }
export interface ChangeMovementSpeedAction extends BaseUIAction { type: UIActionType.ChangeMovementSpeed; characterId: VNID; characterSource?: 'fixed' | 'player'; how?: 'faster' | 'slower' | 'set' | 'normal'; amount?: number; seconds?: number; walkKeepsPace?: boolean; }
export interface PickUpAction extends BaseUIAction { type: UIActionType.PickUp; characterId: VNID; carried?: import('../features/player-controls/types').VisualTarget; holdX?: number; holdY?: number; }
export interface PutDownAction extends BaseUIAction { type: UIActionType.PutDown; carried?: import('../features/player-controls/types').VisualTarget; }
export interface ShowElementAction extends BaseUIAction { type: UIActionType.ShowElement; targetElementId: VNID; }
export interface HideElementAction extends BaseUIAction { type: UIActionType.HideElement; targetElementId: VNID; }
export interface HideImageAction extends BaseUIAction { type: UIActionType.HideImage; targetCommandId: VNID; visualId?: VNID; destination?: 'owner' | 'scene' | 'screen'; screenId?: VNID; transition?: string; duration?: number; waitForTransition?: boolean; }
export interface CallCommonEventAction extends BaseUIAction { type: UIActionType.CallCommonEvent; commonEventId: VNID; argumentVariables?: Record<VNID, VNID>; arguments?: Record<VNID, string | number | boolean>; }
export interface GiveItemAction extends BaseUIAction { type: UIActionType.GiveItem; itemId: VNID; quantity?: number; }
export interface ItemOutcomeActions { onSuccess?: VNUIAction[]; onFailure?: VNUIAction[]; }
export interface UseItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.UseItem; itemId: VNID; }
export interface DestroyItemAction extends BaseUIAction { type: UIActionType.DestroyItem; itemId: VNID; quantity?: number; all?: boolean; }
export interface UseSelectedItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.UseSelectedItem; }
export interface CarryItemAction extends BaseUIAction { type: UIActionType.CarryItem; itemId: VNID; }
export interface RestockCollectionAction extends BaseUIAction { type: UIActionType.RestockCollection; collectionId: VNID; }
export interface BuyItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.BuyItem; itemId: VNID; collectionId: VNID; quantity?: number; }
export interface SellItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.SellItem; itemId: VNID; collectionId: VNID; quantity?: number; }
export interface BuySelectedItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.BuySelectedItem; collectionId: VNID; quantity?: number; }
export interface SellSelectedItemAction extends BaseUIAction, ItemOutcomeActions { type: UIActionType.SellSelectedItem; collectionId: VNID; quantity?: number; }
export interface StartTimerAction extends BaseUIAction, TimerDisplayFields { clockMode?: 'seconds'; saveLoadPolicy?: 'restore' | 'restart'; type: UIActionType.StartTimer; timerId?: string; variableId?: VNID; mode?: 'countdown' | 'stopwatch'; duration: number; from?: number; interval?: number;  changeBy?: number; countTo?: number; loop?: boolean; resume?: boolean; keepAcrossGames?: boolean; rememberBetweenSessions?: boolean; onComplete?: VNUIAction[]; }
export interface StopTimerAction extends BaseUIAction { type: UIActionType.StopTimer; timerId?: string; }
export interface UnlockAchievementAction extends BaseUIAction { type: UIActionType.UnlockAchievement; achievementId?: VNID; }
export interface SetTimeOfDayAction extends BaseUIAction { type: UIActionType.SetTimeOfDay; mode: 'set' | 'advance'; hour?: number; hours?: number; transitionDuration?: number; }
export interface ClearUiPaletteAction extends BaseUIAction { type: UIActionType.ClearUiPalette; }

export interface StartNewGameAction extends BaseUIAction {
    type: UIActionType.StartNewGame;
    chapterId?: VNID;
}

export type VNUIAction = ShowCharacterAction | HideCharacterAction | DisplayDialogueAction | RunActionListAction | ChangeBackgroundAction | ShowImageAction | BaseUIAction | StartNewGameAction | GoToScreenAction | JumpToSceneAction | JumpToLabelAction | SetVariableAction | ResetVariableAction | PlaySoundAction | PlayMusicAction | StopMusicAction | ChangeMusicAction | SaveSlotsPageAction | ShowSpotlightAction | HideSpotlightAction | ShowFlashlightAction | HideFlashlightAction | RemoveFlashlightAction | LoadGameAction | SaveGameAction | CycleLayerAssetAction | ToggleScreenAction | OpenURLAction | PlayAnimationAction | ChangeImageAction | ChangePoseAction | ChangeCharacterAction | PlayCharacterAnimationAction | CharacterMovementAction | ChangeMovementSpeedAction | ChangeAnimationSpeedAction | PickUpAction | PutDownAction | ShowElementAction | HideElementAction | HideImageAction | CallCommonEventAction | GiveItemAction | UseItemAction | DestroyItemAction | UseSelectedItemAction | CarryItemAction | RestockCollectionAction | BuyItemAction | SellItemAction | BuySelectedItemAction | SellSelectedItemAction | DeleteSaveAction | ShowPhoneAction | HidePhoneAction | ShowPhoneTextAction | HidePhoneTextAction | ShowPhoneHistoryAction | ShowPhoneContactsAction | OpenPhoneAppAction | ShowMapAction | ShowMiniGameAction | StartTimerAction | StopTimerAction | SetTimeOfDayAction | ClearUiPaletteAction | StopSoundAction | PlayVideoAction | SetLanguageAction | SetFullscreenAction | CloseScreenAction | UnlockAchievementAction;
