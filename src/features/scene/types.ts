import type { ClickFeedbackPolicy } from '../pointer-feedback/model';
import { VNID, VNPosition, VNTransition, VNContentBox } from '../../types';
export type { VNContentBox } from '../../types';
import { VNSetVariableOperator } from '../variables/types';
import { TextEffectName } from './textEffects';
import { JumpToSceneAction, SetVariableAction, VNTextAlign, VNVAlign, VNCondition, VNUIAction, VNParallaxSettings, VNValueCalc, VNTextScroll } from '../../types/shared';
import type { VNScreenOverlayEffectType, VNSnowAshVariant } from '../../types';
import type { EasingType } from '../../components/live-preview/systems/easingFunctions';
import type { PhonePortraitSource } from '../ui/types';
import type { TimerDisplayFields } from '../timers/timerDisplay';

export interface CommandModifiers {
    runAsync?: boolean;
    stackId?: string;
    stackOrder?: number;
}

export const BLOCKING_COMMAND_TYPES = [
    'Dialogue',
    'Choice',
    'TextInput',
    'BranchStart',
    'BranchElseIf',
    'BranchElse',
    'BranchEnd',
    'Jump',
    'JumpToLabel',
    'ShowScreen',
] as const;

export const UNPREDICTABLE_ASYNC_COMMANDS = [
    'PlayMovie',
    'Wait',
] as const;

export enum CommandType {
    Dialogue = 'Dialogue',
    SetBackground = 'SetBackground',
    ShowCharacter = 'ShowCharacter',
    HideCharacter = 'HideCharacter',
    SetCharacterLayer = 'SetCharacterLayer',
    SetCharacterPose = 'SetCharacterPose',
    PlayCharacterAnimation = 'PlayCharacterAnimation',
    CharacterMovement = 'CharacterMovement',
    ChangeMovementSpeed = 'ChangeMovementSpeed',
    ChangeAnimationSpeed = 'ChangeAnimationSpeed',
    PickUp = 'PickUp',
    PutDown = 'PutDown',
    Choice = 'Choice',
    BranchStart = 'BranchStart',
    BranchElseIf = 'BranchElseIf',
    BranchElse = 'BranchElse',
    BranchEnd = 'BranchEnd',
    SetVariable = 'SetVariable',
    TextInput = 'TextInput',
    Jump = 'Jump',
    Label = 'Label',
    JumpToLabel = 'JumpToLabel',
    PlayMusic = 'PlayMusic',
    StopMusic = 'StopMusic',
    ChangeMusic = 'ChangeMusic',
    PlaySoundEffect = 'PlaySoundEffect',
    StopSoundEffect = 'StopSoundEffect',
    PlayMovie = 'PlayMovie',
    StopMovie = 'StopMovie',
    Wait = 'Wait',
    ShakeScreen = 'ShakeScreen',
    TintScreen = 'TintScreen',
    PanZoomScreen = 'PanZoomScreen',
    ResetScreenEffects = 'ResetScreenEffects',
    FlashScreen = 'FlashScreen',
    AutoSave = 'AutoSave',
    SetScreenOverlayEffect = 'SetScreenOverlayEffect',
    ShowScreen = 'ShowScreen',
    HideScreen = 'HideScreen',
    ShowText = 'ShowText',
    ShowImage = 'ShowImage',
    HideText = 'HideText',
    HideImage = 'HideImage',
    ShowButton = 'ShowButton',
    HideButton = 'HideButton',
    ShowItem = 'ShowItem',
    CreditRoll = 'CreditRoll',
    Group = 'Group',
    RunScript = 'RunScript',
    SpawnParticles = 'SpawnParticles',
    StopParticles = 'StopParticles',
    CallCommonEvent = 'CallCommonEvent',
    ShowHotSpot = 'ShowHotSpot',
    HideHotSpot = 'HideHotSpot',
    TweenElement = 'TweenElement',
    MoveCharacter = 'MoveCharacter',
    GiveItem = 'GiveItem',
    UseItem = 'UseItem',
    DestroyItem = 'DestroyItem',
    RestockCollection = 'RestockCollection',
    BuyItem = 'BuyItem',
    SellItem = 'SellItem',
    Lightning = 'Lightning',
    Flashlight = 'Flashlight',
    RemoveFlashlight = 'RemoveFlashlight',
    Spotlight = 'Spotlight',
    Fireworks = 'Fireworks',
    PlaceLights = 'PlaceLights',
    ClearLights = 'ClearLights',
    ShowPhone = 'ShowPhone',
    HidePhone = 'HidePhone',
    ShowPhoneText = 'ShowPhoneText',
    HidePhoneText = 'HidePhoneText',
    PhoneIncomingText = 'PhoneIncomingText',
    PhoneIncomingCall = 'PhoneIncomingCall',
    StartPhoneCall = 'StartPhoneCall',
    ShowMap = 'ShowMap',
    PhoneNotify = 'PhoneNotify',
    PhoneGroupEvent = 'PhoneGroupEvent',
    StartTimer = 'StartTimer',
    StopTimer = 'StopTimer',
    SetTimeOfDay = 'SetTimeOfDay',
    UnlockAchievement = 'UnlockAchievement',
    ShowMiniGame = 'ShowMiniGame',
    ColorGrade = 'ColorGrade',
}

export const REACTIVE_VISUAL_TYPES: ReadonlySet<CommandType> = new Set([
    CommandType.SetBackground,
    CommandType.ShowImage,
    CommandType.ShowText,
    CommandType.ShowButton,
    CommandType.ShowItem,
    CommandType.ShowCharacter,
    CommandType.ShowHotSpot,
]);

export const REACTIVE_FX_TYPES: ReadonlySet<CommandType> = new Set([
    CommandType.Spotlight,
    CommandType.Flashlight,
    CommandType.PlaceLights,
    CommandType.SetScreenOverlayEffect,
]);

interface BaseCommand {
    id: VNID;
    type: CommandType;
    conditions?: VNCondition[];
    liveConditions?: boolean;
    liveTransition?: 'instant' | 'fade';
    liveTransitionDuration?: number;
    liveEffects?: import('../../types/shared').VNLiveEffect[];
    modifiers?: CommandModifiers;
    layer?: number;
    parallaxDepth?: number;
    note?: string;
}

export type VNTextEffectType = 'none' | TextEffectName;

export interface VNDialogueTextEffect {
    type: VNTextEffectType;
    speed?: number;
    intensity?: number;
}

export interface DialogueCommand extends BaseCommand {
    voiceDisabled?: boolean;
    textEffectDisabled?: boolean;
    type: CommandType.Dialogue;
    characterId: VNID | null;
    characterSource?: 'fixed' | 'player';
    text: string;
    voiceAudioId?: VNID | null;
    textEffect?: VNDialogueTextEffect;
    textEffects?: import('../dialogue-effects/model').TextEffectStack;
    textEffectGroups?: import('../dialogue-effects/groups').TextEffectGroups;
    textboxThemeId?: VNID | null;
    thought?: boolean;
    keepOnScreen?: boolean;
    keepOpenDuringChoices?: boolean;
    textSpeed?: number;
    timeLimit?: number;
    timeLimitLocked?: boolean;
    showTimer?: boolean;
    append?: boolean;
    appendPause?: number;
    typingBlip?: import('../character/types').VNTypingBlip | 'silent';
    noPunctuationPauses?: boolean;
}

export interface SetBackgroundCommand extends BaseCommand {
    type: CommandType.SetBackground;
    backgroundId: VNID;
    backgroundColor?: string;
    transition: VNTransition;
    duration: number;
    loop?: boolean;
    trimStart?: number;
    trimEnd?: number;
    stack?: boolean;
}

export type VNCharacterVisualEffectType = 'none' | 'shake' | 'bounce' | 'float' | 'pulse' | 'glow' | 'tint' | 'silhouette' | 'breathing' | 'flicker' | 'glitch' | 'wobble';

export interface VNCharacterVisualEffect {
    type: VNCharacterVisualEffectType;
    speed?: number;
    intensity?: number;
    color?: string;
    colors?: string[];
    rimSize?: number;
    wobbleSize?: number;
}

export interface ShowCharacterCommand extends BaseCommand {
    type: CommandType.ShowCharacter;
    encounter?: import('../character-actions/contracts').CharacterEncounterOptions;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    expressionId: VNID;
    playerExpressionIds?: Record<VNID, VNID | null>;
    poseId?: VNID;
    position: VNPosition;
    transition: VNTransition;
    duration: number;
    startPosition?: VNPosition;
    endPosition?: VNPosition;
    keepPosition?: boolean;
    scale?: number;
    inverted?: boolean;
    rotation?: number;
    flipY?: boolean;
    visualEffects?: VNCharacterVisualEffect[];
    visualEffect?: VNCharacterVisualEffect;
    layerOverrides?: Record<VNID, VNID | null>;
    contentBox?: VNContentBox;
}

export interface HideCharacterCommand extends BaseCommand {
    type: CommandType.HideCharacter;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    transition: VNTransition;
    duration: number;
    startPosition?: VNPosition;
    endPosition?: VNPosition;
}

export interface SetCharacterLayerCommand extends BaseCommand {
    type: CommandType.SetCharacterLayer;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    layers: Array<{ layerId: VNID; assetId: VNID | null }>;
    transition?: VNTransition;
    duration?: number;
}

export interface SetCharacterPoseCommand extends BaseCommand {
    playerPoseIds?: Record<VNID, VNID | null>;
    type: CommandType.SetCharacterPose;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    poseId?: VNID;
    transition?: VNTransition;
    duration?: number;
}

export interface PlayCharacterAnimationCommand extends BaseCommand {
    playerAnimationIds?: Record<VNID, VNID | null>;
    type: CommandType.PlayCharacterAnimation;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    animationId?: VNID | null;
    holdStill?: boolean;
    waitUntilEnds?: boolean;
}

export interface ChangeMovementSpeedCommand extends BaseCommand {
    type: CommandType.ChangeMovementSpeed;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    how?: 'faster' | 'slower' | 'set' | 'normal';
    amount?: number;
    seconds?: number;
    walkKeepsPace?: boolean;
}

export interface ChangeAnimationSpeedCommand extends BaseCommand {
    type: CommandType.ChangeAnimationSpeed;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    how?: 'faster' | 'slower' | 'set' | 'normal';
    amount?: number;
    seconds?: number;
    animationId?: VNID;
}

export interface CharacterMovementCommand extends BaseCommand {
    type: CommandType.CharacterMovement;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    moving?: 'stop' | 'start';
}

export interface PickUpCommand extends BaseCommand {
    type: CommandType.PickUp;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    carried?: import('../player-controls/types').VisualTarget;
    holdX?: number;
    holdY?: number;
}
export interface PutDownCommand extends BaseCommand {
    type: CommandType.PutDown;
    carried?: import('../player-controls/types').VisualTarget;
}

export type ChoiceAction = VNUIAction;

export interface ChoiceOption {
    id: VNID;
    text: string;
    actions?: ChoiceAction[];
    conditions?: VNCondition[];
    targetSceneId?: VNID;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    image?: { type: 'image' | 'video'; id: VNID; trimStart?: number; trimEnd?: number } | null;
    hoverImage?: { type: 'image' | 'video'; id: VNID; trimStart?: number; trimEnd?: number } | null;
    backgroundColor?: string;
    hoverBackgroundColor?: string;
    textColor?: string;
    fontSize?: number;
    borderRadius?: number;
}
export interface ChoiceCommand extends BaseCommand {
    emptyChoice?: { type: 'continue' | 'option'; option?: ChoiceOption };
    type: CommandType.Choice;
    options: ChoiceOption[];
    layout?: 'vertical' | 'horizontal' | 'free';
    timeLimit?: number;
    showTimer?: boolean;
    timeoutBehavior?: 'option' | 'actions';
    timeoutOptionId?: VNID;
    timeoutActions?: VNUIAction[];
}

export interface StartTimerCommand extends BaseCommand, TimerDisplayFields {
    clockMode?: 'seconds';
    saveLoadPolicy?: 'restore' | 'restart';
    type: CommandType.StartTimer;
    timerId?: string;
    variableId: VNID;
    mode?: 'countdown' | 'stopwatch';
    duration: number;
    from?: number;
    interval?: number;
    changeBy?: number;
    countTo?: number;
    loop?: boolean;
    resume?: boolean;
    keepAcrossGames?: boolean;
    rememberBetweenSessions?: boolean;
    onComplete?: VNUIAction[];
    blockEngine?: boolean;
}

export interface UnlockAchievementCommand extends BaseCommand {
    type: CommandType.UnlockAchievement;
    achievementId: VNID;
}

export interface StopTimerCommand extends BaseCommand {
    type: CommandType.StopTimer;
    timerId?: string;
}

export interface SetTimeOfDayCommand extends BaseCommand {
    type: CommandType.SetTimeOfDay;
    mode: 'set' | 'advance';
    hour?: number;
    hours?: number;
    transitionDuration?: number;
}

export interface BranchStartCommand extends BaseCommand {
    type: CommandType.BranchStart;
    name: string;
    color: string;
    branchId: VNID;
    isCollapsed?: boolean;
}

export interface BranchElseIfCommand extends BaseCommand {
    type: CommandType.BranchElseIf;
    branchId: VNID;
}

export interface BranchElseCommand extends BaseCommand {
    type: CommandType.BranchElse;
    branchId: VNID;
}

export interface BranchEndCommand extends BaseCommand {
    type: CommandType.BranchEnd;
    branchId: VNID;
}

export interface SetVariableCommand extends BaseCommand {
    type: CommandType.SetVariable;
    variableId: VNID;
    operator: VNSetVariableOperator;
    value: string | number | boolean;
    randomMode?: 'integer' | 'continuous' | 'dice';
    diceCount?: number;
    diceSides?: number;
    diceBonus?: number;
    calculationFallback?: 'retain' | 'value';
    randomMin?: number;
    randomMax?: number;
    valueSource?: 'variable' | 'calc';
    valueVariableId?: VNID;
    calc?: VNValueCalc;
}

export interface TextInputCommand extends BaseCommand {
    type: CommandType.TextInput;
    variableId: VNID;
    prompt: string;
    placeholder?: string;
    maxLength?: number;
    defaultValue?: string;
}

export interface JumpCommand extends BaseCommand {
    type: CommandType.Jump;
    targetSceneId: VNID;
    transition?: VNSceneTransitionType;
    transitionColor?: string;
}

export interface LabelCommand extends BaseCommand {
    type: CommandType.Label;
    labelId: string;
}

export interface JumpToLabelCommand extends BaseCommand {
    type: CommandType.JumpToLabel;
    labelId: string;
}

export interface VNAudioAdjust {
    speed?: number;
    reverse?: boolean;
    keepPitch?: boolean;
}

export interface PlayMusicCommand extends BaseCommand {
    type: CommandType.PlayMusic;
    audioId: VNID;
    loop: boolean;
    fadeDuration: number;
    volume?: number;
    audioAdjust?: VNAudioAdjust;
}
export interface ChangeMusicCommand extends BaseCommand {
    type: CommandType.ChangeMusic;
    speed?: number;
    keepPitch?: boolean;
    backwards?: boolean;
    glide?: number;
}
export interface StopMusicCommand extends BaseCommand {
    type: CommandType.StopMusic;
    fadeDuration: number;
}
export interface PlaySoundEffectCommand extends BaseCommand {
    type: CommandType.PlaySoundEffect;
    audioId: VNID;
    volume?: number;
    audioAdjust?: VNAudioAdjust;
    loop?: boolean;
    ambient?: boolean;
}
export interface StopSoundEffectCommand extends BaseCommand {
    type: CommandType.StopSoundEffect;
    audioId?: VNID;
    fadeDuration?: number;
}
export interface PlayMovieCommand extends BaseCommand {
    failureBehavior?: 'continue';
    type: CommandType.PlayMovie;
    videoId: VNID;
    waitsForCompletion: boolean;
    trimStart?: number;
    trimEnd?: number;
    displayMode?: 'fullscreen' | 'overlay';
    loop?: boolean;
    holdLastFrame?: boolean;
    transition?: VNTransition;
    transitionDuration?: number;
    blockInput?: boolean;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    opacity?: number;
    objectFit?: 'cover' | 'contain' | 'fill' | 'custom';
    liveReplay?: 'restart' | 'pause';
}
export interface StopMovieCommand extends BaseCommand {
    type: CommandType.StopMovie;
}

export interface WaitCommand extends BaseCommand {
    type: CommandType.Wait;
    duration: number;
    waitForInput?: boolean;
    waitIndefinitelyForInput?: boolean;
    waitForItems?: boolean;
    targetItemIds?: VNID[];
    targetItemCounts?: Record<VNID, number>;
    itemsMode?: 'all' | 'any';
    waitForCondition?: boolean;
    waitConditions?: VNCondition[];
}
export interface ShakeScreenCommand extends BaseCommand {
    type: CommandType.ShakeScreen;
    duration: number;
    intensity: number;
    intensityVariableId?: VNID | null;
}

export interface TintScreenCommand extends BaseCommand {
    type: CommandType.TintScreen;
    color: string;
    duration: number;
    opacity?: number;
    opacityVariableId?: VNID | null;
}
export interface PanZoomScreenCommand extends BaseCommand {
    type: CommandType.PanZoomScreen;
    zoom: number;
    panX: number;
    panY: number;
    duration: number;
    zoomVariableId?: VNID | null;
    panXVariableId?: VNID | null;
    panYVariableId?: VNID | null;
}
export interface ResetScreenEffectsCommand extends BaseCommand {
    type: CommandType.ResetScreenEffects;
    duration: number;
}
export interface ColorGradeCommand extends BaseCommand {
    type: CommandType.ColorGrade;
    target: 'character' | 'background' | 'scene';
    characterId?: VNID;
    preset?: string;
    tintColor?: string;
    tintStrength?: number;
    brightness?: number;
    saturation?: number;
    durationSec?: number;
    clear?: boolean;
}
export interface AutoSaveCommand extends BaseCommand {
    type: CommandType.AutoSave;
    slotNumber?: number;
}

export interface FlashScreenCommand extends BaseCommand {
    type: CommandType.FlashScreen;
    color: string;
    duration: number;
    durationVariableId?: VNID | null;
}

export interface LightningCommand extends BaseCommand {
    type: CommandType.Lightning;
    color?: string;
    intensity?: number;
    intensityVariableId?: VNID | null;
    duration?: number;
    flashes?: 1 | 2 | 3;
    thunderSfxId?: VNID | null;
    thunderDelay?: number;
    thunderVolume?: number;
    affectsDialogue?: boolean;
    storm?: 'once' | 'continuous' | 'stop';
    intervalMin?: number;
    intervalMax?: number;
}

export interface FireworksCommand extends BaseCommand {
    type: CommandType.Fireworks;
    colors?: string[];
    bursts?: number;
    duration?: number;
    intensity?: number;
    burstsVariableId?: VNID | null;
    intensityVariableId?: VNID | null;
    burstHeightVariableId?: VNID | null;
    burstHeight?: number;
    sfxId?: VNID | null;
    sfxDelay?: number;
    sfxVolume?: number;
    sfxPerBurst?: boolean;
    affectsDialogue?: boolean;
}

export type VNLightType = 'candle' | 'star' | 'christmas' | 'sunbeam' | 'shimmer' | 'fireworks';
export type VNLightTwinkle = 'steady' | 'fade' | 'blink' | 'chase';

export interface VNLight {
    id: VNID;
    type: VNLightType;
    x: number;
    y: number;
    size?: number;
    color?: string;
    twinkle?: VNLightTwinkle;
    twinkleSpeed?: number;
    brightness?: number;
    angle?: number;
    length?: number;
    width?: number;
    height?: number;
    sparkles?: boolean;
    spread?: number;
    every?: number;
}

export interface PlaceLightsCommand extends BaseCommand {
    type: CommandType.PlaceLights;
    lights: VNLight[];
    aboveCharacters?: boolean;
    brightnessVariableId?: VNID | null;
    effectStyle?: 'enhanced';
    lightCharacters?: boolean;
    lightStrength?: number;
    lightReach?: number;
}

export interface ClearLightsCommand extends BaseCommand {
    type: CommandType.ClearLights;
}

export interface RemoveFlashlightCommand extends BaseCommand {
    type: CommandType.RemoveFlashlight;
}

export interface FlashlightCommand extends BaseCommand {
    lightCharacters?: boolean;
    lightStrength?: number;
    type: CommandType.Flashlight;
    enabled: boolean;
    radius?: number;
    softness?: number;
    darkness?: number;
    radiusVariableId?: VNID | null;
    darknessVariableId?: VNID | null;
    color?: string;
    toggleKey?: string;
    sfxId?: VNID | null;
    affectsDialogue?: boolean;
    darkWhenOff?: boolean;
    effectStyle?: 'enhanced';
}

export interface SpotlightCommand extends BaseCommand {
    lightCharacters?: boolean;
    lightStrength?: number;
    type: CommandType.Spotlight;
    enabled: boolean;
    spotlightId?: string;
    sourceX?: number;
    sourceY?: number;
    aimAngle?: number;
    intensity?: number;
    beamWidth?: number;
    sourceWidth?: number;
    height?: number;
    falloff?: number;
    color?: string;
    followMouse?: boolean;
    swivelMax?: number;
    toggleKey?: string;
    sfxId?: VNID | null;
    affectsDialogue?: boolean;
    effectStyle?: 'enhanced';
}

export interface SetScreenOverlayEffectCommand extends BaseCommand {
    type: CommandType.SetScreenOverlayEffect;
    effectType: VNScreenOverlayEffectType;
    intensity: number;
    intensityVariableId?: VNID | null;
    variant?: VNSnowAshVariant;
    color?: string;
    duration?: number;
    params?: import('../../types/screen-effects').VNEffectParams;
    effectStyle?: 'enhanced';
}
export interface ShowScreenCommand extends BaseCommand {
    type: CommandType.ShowScreen;
    screenId: VNID;
}

export interface HideScreenCommand extends BaseCommand {
    type: CommandType.HideScreen;
    screenId?: VNID;
    all?: boolean;
}

export interface VNTextShadow {
    enabled: boolean;
    offsetX: number;
    offsetY: number;
    blur: number;
    color: string;
}

export interface VNTextGradient {
    enabled: boolean;
    type: 'linear' | 'radial';
    angle: number;
    colors: string[];
}

export interface VNTextBorder {
    enabled: boolean;
    width: number;
    color: string;
}

export interface ShowTextCommand extends BaseCommand {
    type: CommandType.ShowText;
    text: string;
    x: number;
    y: number;
    fontSize: number;
    fontFamily: string;
    color: string;
    width?: number;
    height?: number;
    fontWeight?: 'normal' | 'bold';
    fontStyle?: 'normal' | 'italic';
    letterSpacing?: number;
    textShadow?: VNTextShadow;
    textGradient?: VNTextGradient;
    textBorder?: VNTextBorder;
    textAlign?: VNTextAlign;
    verticalAlign?: VNVAlign;
    transition: VNTransition;
    duration: number;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    liveText?: boolean;
    scroll?: VNTextScroll;
}

export interface ShowImageCommand extends BaseCommand {
    type: CommandType.ShowImage;
    imageId: VNID;
    trimStart?: number;
    trimEnd?: number;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    opacity: number;
    scaleX?: number;
    scaleY?: number;
    flipX?: boolean;
    flipY?: boolean;
    transition: VNTransition;
    duration: number;
    fitToContent?: boolean;
    contentBox?: VNContentBox;
    liveReplay?: 'restart' | 'pause' | 'once';
}

export interface HideTextCommand extends BaseCommand {
    type: CommandType.HideText;
    targetCommandId: VNID;
    transition: VNTransition;
    duration: number;
}

export interface HideImageCommand extends BaseCommand {
    type: CommandType.HideImage;
    targetCommandId: VNID;
    transition: VNTransition;
    duration: number;
}

export interface ShowButtonCommand extends BaseCommand, ClickFeedbackPolicy {
    type: CommandType.ShowButton;
    text: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    anchorX?: number;
    anchorY?: number;
    backgroundColor?: string;
    textColor?: string;
    fontSize?: number;
    fontWeight?: 'normal' | 'bold';
    textAlign?: 'left' | 'center' | 'right';
    paddingX?: number;
    borderRadius?: number;
    opacity?: number;
    image?: { type: 'image' | 'video', id: VNID, trimStart?: number, trimEnd?: number } | null;
    hoverImage?: { type: 'image' | 'video', id: VNID, trimStart?: number, trimEnd?: number } | null;
    imageSizing?: 'box';
    onClick: VNUIAction;
    actions?: VNUIAction[];
    clickSound?: VNID | null;
    waitForClick?: boolean;
    quickMenuMode?: boolean;
    transition?: VNTransition;
    duration?: number;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    showConditions?: VNCondition[];
    contentBox?: VNContentBox;
}

export interface HideButtonCommand extends BaseCommand {
    type: CommandType.HideButton;
    targetCommandId: VNID;
    transition?: VNTransition;
    duration?: number;
}

export interface ShowItemCommand extends BaseCommand, ClickFeedbackPolicy {
    type: CommandType.ShowItem;
    itemId: VNID;
    quantity?: number;
    x: number;
    y: number;
    width?: number;
    height?: number;
    anchorX?: number;
    anchorY?: number;
    opacity?: number;
    image?: { type: 'image' | 'video', id: VNID, trimStart?: number, trimEnd?: number } | null;
    hoverImage?: { type: 'image' | 'video', id: VNID, trimStart?: number, trimEnd?: number } | null;
    imageSizing?: 'box';
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    giveOnClick?: boolean;
    draggable?: boolean;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: { type: 'image' | 'video'; id: VNID } | null;
    removeAfterPickup?: boolean;
    pickUpOnce?: boolean;
    actions?: VNUIAction[];
    clickSound?: VNID | null;
    showConditions?: VNCondition[];
    transition?: VNTransition;
    duration?: number;
}

export interface GroupCommand extends BaseCommand {
    type: CommandType.Group;
    name: string;
    commandIds: VNID[];
    collapsed?: boolean;
}

export interface CreditEntry {
    kind: 'heading' | 'credit';
    label: string;
    value?: string;
}

export interface CreditRollCommand extends BaseCommand {
    type: CommandType.CreditRoll;
    entries: CreditEntry[];
    duration: number;
    scrollSpeed?: number;
    scrollTiming?: 'speed';
    headingColor?: string;
    headingSize?: number;
    roleSize?: number;
    nameSize?: number;
    textReadability?: 'shadow' | 'plain';
    backgroundColor: string;
    textColor: string;
    allowSkip: boolean;
    onComplete: 'advance' | 'title';
    backgrounds?: CreditBackground[];
    media?: CreditMedia[];
}

export interface CreditMedia {
    assetId: VNID | null;
    trimStart?: number;
    trimEnd?: number;
    x: number;
    y: number;
    width: number;
    height: number;
    opacity: number;
    objectFit: 'cover' | 'contain' | 'fill' | 'custom';
    showAt: number;
    hideAt: number;
    transition: 'fade' | 'instant';
    transitionDuration: number;
}

export interface CreditBackground {
    assetId: VNID | null;
    trimStart?: number;
    trimEnd?: number;
    displayDuration: number;
    transition: 'fade' | 'dissolve' | 'instant';
    transitionDuration: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    opacity?: number;
    objectFit?: 'cover' | 'contain' | 'fill' | 'custom';
}

export interface RunScriptCommand extends BaseCommand {
    type: CommandType.RunScript;
    scriptId: VNID;
    waitForCompletion: boolean;
    arguments?: Record<VNID, string | number | boolean>;
}

export type VNParticleShape = 'circle' | 'square' | 'star' | 'heart' | 'sparkle' | 'custom';

export interface VNParticleConfig {
    behaviorVersion?: 'particles-v1';
    layer?: number;
    missingImage?: 'circle' | 'hide';
    tintImage?: boolean;
    name?: string;
    preset?: 'none' | 'fireflies' | 'sparks' | 'bubbles' | 'confetti' | 'embers' | 'dust' | 'petals' | 'magic' | 'stars';
    shape: VNParticleShape;
    colors: string[];
    emitRate: number;
    lifetime: number;
    speedMin: number;
    speedMax: number;
    sizeMin: number;
    sizeMax: number;
    gravity: number;
    wind: number;
    directionMin: number;
    directionMax: number;
    emitterX: number;
    emitterY: number;
    emitterWidth: number;
    emitterHeight: number;
    fadeOut: boolean;
    shrink: boolean;
    rotationSpeed: number;
    upright?: boolean;
    opacity: number;
    blendMode?: 'source-over' | 'screen' | 'lighter' | 'overlay';
    customImageId?: VNID | null;
    weave?: boolean;
    weaveFront?: number;
    pulse?: boolean;
    halo?: boolean;
    lightCharacters?: boolean;
    lightStrength?: number;
    lightReach?: number;
    aroundCharacters?: 'bounce' | 'flow';
    startFrom?: { kind: 'character'; id: string; x?: number; y?: number; spreadX?: number; spreadY?: number };
    sendTo?: { kind: 'character' | 'picture' | 'hotspot'; id: string };
    sendCount?: number;
    burstCount?: number;
    flightTime?: number;
    skimTime?: number;
}

export interface SpawnParticlesCommand extends BaseCommand {
    particleEffectId?: VNID;
    arrive?: 'each';
    arriveActions?: import('../../types/shared').VNUIAction[];
    type: CommandType.SpawnParticles;
    particleTag: string;
    config: VNParticleConfig;
    duration: number;
    emitRateVariableId?: VNID | null;
    windVariableId?: VNID | null;
    gravityVariableId?: VNID | null;
    opacityVariableId?: VNID | null;
}

export interface StopParticlesCommand extends BaseCommand {
    type: CommandType.StopParticles;
    particleTag: string;
    fadeDuration: number;
}

export interface CallCommonEventCommand extends BaseCommand {
    argumentVariables?: Record<VNID, VNID>;
    type: CommandType.CallCommonEvent;
    commonEventId: VNID;
    arguments?: Record<VNID, string | number | boolean>;
}

export interface draggableImageElementRegion {
    id: VNID;
    name: string;
    shape: 'rect' | 'circle' | 'poly';
    coords: number[];
    actions: VNUIAction[];
    tooltip?: string;
    cursor?: string;
    cursorImage?: { type: 'image'; id: VNID } | null;
    highlightColor?: string;
    conditions?: VNCondition[];
    selectedConditions?: VNCondition[];
}

export interface ShowHotSpotCommand extends BaseCommand, ClickFeedbackPolicy {
    arrival?: import('../player-controls/types').ArrivalTrigger;
    follow?: import('../player-controls/types').VisualTarget;
    followSize?: number;
    type: CommandType.ShowHotSpot;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    shape: 'rect' | 'circle' | 'poly';
    points?: number[];
    trigger: 'click' | 'hover' | 'drag-drop' | 'arrival';
    actions: VNUIAction[];
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: { type: 'image' | 'video'; id: VNID } | null;
    conditions?: VNCondition[];
    acceptedTag?: string;
    highlightColor?: string;
    visible?: boolean;
    visibleOpacity?: number;
    advanceOnTrigger?: boolean;
}

export interface HideHotSpotCommand extends BaseCommand {
    type: CommandType.HideHotSpot;
    targetCommandId: VNID;
}

export type TweenTargetType = 'character' | 'image' | 'text' | 'button' | 'screen' | 'movie';

export interface TweenElementCommand extends BaseCommand {
    type: CommandType.TweenElement;
    targetId: VNID;
    targetType: TweenTargetType;
    duration: number;
    easing?: EasingType;
    waitForCompletion?: boolean;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    opacity?: number;
    rotation?: number;
    scaleX?: number;
    scaleY?: number;
    scale?: number;
    fontSize?: number;
    borderRadius?: number;
    color?: string;
    backgroundColor?: string;
    zoom?: number;
    panX?: number;
    panY?: number;
}

export interface MoveCharacterCommand extends BaseCommand {
    type: CommandType.MoveCharacter;
    characterId: VNID;
    characterSource?: 'fixed' | 'player';
    toPosition: VNPosition;
    fromPosition?: VNPosition;
    duration: number;
    easing?: EasingType;
    waitForCompletion?: boolean;
    scale?: number;
    opacity?: number;
    rotation?: number;
}

export type VNCommand =
  | DialogueCommand | SetBackgroundCommand | ShowCharacterCommand | HideCharacterCommand | SetCharacterLayerCommand | SetCharacterPoseCommand | PlayCharacterAnimationCommand | CharacterMovementCommand | ChangeMovementSpeedCommand | ChangeAnimationSpeedCommand | PickUpCommand | PutDownCommand
    | ChoiceCommand | BranchStartCommand | BranchElseIfCommand | BranchElseCommand | BranchEndCommand | SetVariableCommand | TextInputCommand | JumpCommand | LabelCommand | JumpToLabelCommand
  | PlayMusicCommand | StopMusicCommand | ChangeMusicCommand | PlaySoundEffectCommand | StopSoundEffectCommand | PlayMovieCommand | StopMovieCommand | WaitCommand
  | ShakeScreenCommand | TintScreenCommand | PanZoomScreenCommand | ResetScreenEffectsCommand | ColorGradeCommand
    | FlashScreenCommand | AutoSaveCommand | LightningCommand | FlashlightCommand | RemoveFlashlightCommand | SpotlightCommand | FireworksCommand | PlaceLightsCommand | ClearLightsCommand | SetScreenOverlayEffectCommand | ShowScreenCommand | HideScreenCommand | ShowTextCommand | ShowImageCommand
  | HideTextCommand | HideImageCommand | ShowButtonCommand | HideButtonCommand | ShowItemCommand | CreditRollCommand | GroupCommand | RunScriptCommand
  | SpawnParticlesCommand | StopParticlesCommand | CallCommonEventCommand
  | ShowHotSpotCommand | HideHotSpotCommand
  | TweenElementCommand | MoveCharacterCommand
  | GiveItemCommand | UseItemCommand | DestroyItemCommand | RestockCollectionCommand | BuyItemCommand | SellItemCommand
  | ShowPhoneCommand | HidePhoneCommand | ShowPhoneTextCommand | HidePhoneTextCommand
  | PhoneIncomingTextCommand | PhoneIncomingCallCommand | StartPhoneCallCommand | ShowMapCommand | PhoneNotifyCommand | PhoneGroupEventCommand
  | StartTimerCommand | StopTimerCommand | SetTimeOfDayCommand | ShowMiniGameCommand | UnlockAchievementCommand;

export interface ShowPhoneCommand extends BaseCommand { type: CommandType.ShowPhone; }
export interface HidePhoneCommand extends BaseCommand { type: CommandType.HidePhone; }
export interface ShowPhoneTextCommand extends BaseCommand {
    type: CommandType.ShowPhoneText;
    senderId: VNID | 'player';
    text: string;
    choices?: ChoiceOption[];
    portrait?: PhonePortraitSource;
    image?: { type: 'image' | 'video'; id: VNID } | null;
    chatGroupId?: VNID;
}
export interface HidePhoneTextCommand extends BaseCommand { type: CommandType.HidePhoneText; }

export interface PhoneFollowUp {
    senderId: VNID | 'player';
    text: string;
    portrait?: PhonePortraitSource;
    soundId?: VNID | null;
    delayMs?: number;
    voiceAudioId?: VNID | null;
    image?: { type: 'image' | 'video'; id: VNID } | null;
}

export interface PhoneReply {
    id: VNID;
    text: string;
    conditions?: VNCondition[];
    followUps?: PhoneFollowUp[];
    actions?: VNUIAction[];
    endsCall?: boolean;
}

export interface PhoneIncomingTextCommand extends BaseCommand {
    type: CommandType.PhoneIncomingText;
    senderId: VNID | 'player';
    text: string;
    presentation?: 'notify' | 'open';
    portrait?: PhonePortraitSource;
    soundId?: VNID | null;
    showBadge?: boolean;
    typingMs?: number;
    replies?: PhoneReply[];
    image?: { type: 'image' | 'video'; id: VNID } | null;
    chatGroupId?: VNID;
}

export interface PhoneIncomingCallCommand extends BaseCommand {
    type: CommandType.PhoneIncomingCall;
    callerId: VNID | 'player';
    portrait?: PhonePortraitSource;
    mode?: 'modal' | 'nonblocking';
    whileTalking?: 'wait' | 'keep';
    ringtoneId?: VNID | null;
    ringDurationMs?: number;
    onTimeout?: 'missed' | 'runActions';
    timeoutActions?: VNUIAction[];
    acceptActions?: VNUIAction[];
    declineActions?: VNUIAction[];
    showBadge?: boolean;
    conversation?: PhoneCallConversation;
}

export interface PhoneCallLine {
    id: VNID;
    speakerId: VNID | 'player';
    text: string;
    portrait?: PhonePortraitSource;
    voiceAudioId?: VNID | null;
    waitForVoice?: boolean;
    delayMs?: number;
    soundId?: VNID | null;
    image?: { type: 'image' | 'video'; id: VNID } | null;
    conditions?: VNCondition[];
    replies?: PhoneReply[];
}

export interface PhoneCallConversation {
    lines: PhoneCallLine[];
    endActions?: VNUIAction[];
    autoEnd?: boolean;
}

export interface PhoneConversationEntry {
    id: VNID;
    name?: string;
    conditions?: VNCondition[];
    once?: boolean;
    conversation: PhoneCallConversation;
}

export interface PhoneGroupEventCommand extends BaseCommand {
    type: CommandType.PhoneGroupEvent;
    chatGroupId: VNID;
    event: 'joined' | 'left' | 'renamed' | 'note';
    characterId?: VNID | 'player';
    newName?: string;
    text?: string;
}

export interface PhoneNotifyCommand extends BaseCommand {
    type: CommandType.PhoneNotify;
    title?: string;
    text: string;
    icon?: string;
    iconImage?: { type: 'image'; id: VNID } | null;
    soundId?: VNID | null;
    showBadge?: boolean;
    tapActions?: VNUIAction[];
    presentation?: 'notify' | 'silent';
}

export interface ShowMapCommand extends BaseCommand {
    type: CommandType.ShowMap;
    mapId: VNID;
    allowCancel?: boolean;
}

export interface ShowMiniGameCommand extends BaseCommand {
    type: CommandType.ShowMiniGame;
    gameId: VNID;
}

export interface StartPhoneCallCommand extends BaseCommand {
    type: CommandType.StartPhoneCall;
    contactId: VNID;
    portrait?: PhonePortraitSource;
    conversation?: PhoneCallConversation;
    dialingMs?: number;
    blocking?: boolean;
}

export interface GiveItemCommand extends BaseCommand { type: CommandType.GiveItem; itemId: VNID; quantity?: number; }
export interface UseItemCommand extends BaseCommand { type: CommandType.UseItem; itemId: VNID; onSuccess?: VNUIAction[]; onFailure?: VNUIAction[]; }
export interface DestroyItemCommand extends BaseCommand { type: CommandType.DestroyItem; itemId: VNID; quantity?: number; all?: boolean; }
export interface RestockCollectionCommand extends BaseCommand { type: CommandType.RestockCollection; collectionId: VNID; }
export interface BuyItemCommand extends BaseCommand { type: CommandType.BuyItem; itemId: VNID; collectionId: VNID; quantity?: number; onSuccess?: VNUIAction[]; onFailure?: VNUIAction[]; }
export interface SellItemCommand extends BaseCommand { type: CommandType.SellItem; itemId: VNID; collectionId: VNID; quantity?: number; onSuccess?: VNUIAction[]; onFailure?: VNUIAction[]; }

export type VNSceneTransitionType = 'fade' | 'dissolve' | 'iris-out' | 'wipe-right' | 'slide-left' | 'instant' | `custom:${string}`;

export interface VNTransitionAnimation {
    assetId?: VNID | null;
    frameIds?: VNID[];
    fps?: number;
    duration?: number;
    sfxId?: VNID | null;
}

export interface VNCustomTransition {
    id: VNID;
    name: string;
    close: VNTransitionAnimation;
    open: VNTransitionAnimation;
    holdDuration?: number;
    soundOnAllUses?: boolean;
    fit?: 'cover' | 'contain' | 'stretch';
}

export interface VNScene {
    playerControls?: import('../player-controls/types').PlayerControls;
    id: VNID;
    name: string;
    commands: VNCommand[];
    conditions?: VNCondition[];
    fallbackSceneId?: VNID;
    outTransition?: VNSceneTransitionType;
    outTransitionColor?: string;
    outTransitionDuration?: number;
    inTransition?: VNSceneTransitionType;
    inTransitionDuration?: number;
    inTransitionColor?: string;
    openingPolicy?: 'always';
    parallax?: VNParallaxSettings;
    lookAround?: import('../../types/shared').VNLookAroundSettings;
    dayNight?: { mode: 'cycle' | 'fixed' | 'off'; fixedHour?: number };
    actId?: VNID;
}

export interface VNAct {
    id: VNID;
    name: string;
    emptyBeforeSceneId?: VNID | null;
}
