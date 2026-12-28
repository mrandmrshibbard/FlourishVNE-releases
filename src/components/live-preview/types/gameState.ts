import type { ClickFeedbackPolicy } from '../../../features/pointer-feedback/model';
import type { FeedbackPreferences as importFeedbackPreferences } from '../../../features/pointer-feedback/model';

import React from 'react';

export interface ColorGradeState {
    tintColor?: string;
    tintStrength: number;
    brightness: number;
    saturation: number;
    durationSec: number;
}
import { VNID, VNPosition, VNTransition } from '../../../types';
import { VNCommand } from '../../../features/scene/types';
import { ChoiceOption } from '../../../features/scene/types';
import type { PhoneReply, PhoneFollowUp, PhoneIncomingCallCommand, PhoneCallConversation } from '../../../features/scene/types';
import type { VNScreenOverlayEffect } from '../../../types';
import type { VNCharacterVisualEffect, VNDialogueTextEffect, VNParticleConfig, VNLight } from '../../../features/scene/types';
import type { PhonePortraitSource } from '../../../features/ui/types';

export type StageSize = { width: number; height: number };

export interface TextOverlay {
    instanceId?: string;
    id: VNID;
    layer?: number;
    parallaxDepth?: number;
    text: string;
    rawText?: string;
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
    textShadow?: { enabled: boolean; offsetX: number; offsetY: number; blur: number; color: string };
    textGradient?: { enabled: boolean; type: 'linear' | 'radial'; angle: number; colors: string[] };
    textBorder?: { enabled: boolean; width: number; color: string };
    textAlign?: 'left' | 'center' | 'right';
    verticalAlign?: 'top' | 'middle' | 'bottom';
    transition?: VNTransition;
    duration?: number;
    action?: 'show' | 'hide';
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    conditions?: import('../../../types/shared').VNCondition[];
    live?: boolean;
    liveTransition?: 'instant' | 'fade';
    liveTransitionDuration?: number;
    liveEffects?: import('../../../types/shared').VNLiveEffect[];
    scroll?: import('../../../types/shared').VNTextScroll;
}

export interface ImageOverlay {
    controlContentBox?: import('../../../types').VNContentBox;
    controlOwner?: {kind:'scene'|'screen';id:string};
    instanceId?: string;
    id: VNID;
    layer?: number;
    parallaxDepth?: number;
    imageUrl?: string;
    videoUrl?: string;
    isVideo?: boolean;
    videoLoop?: boolean;
    videoTrimStart?: number;
    videoTrimEnd?: number;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    opacity: number;
    scaleX: number;
    scaleY: number;
    flipX?: boolean;
    flipY?: boolean;
    transition?: VNTransition;
    duration?: number;
    fitToContent?: boolean;
    action?: 'show' | 'hide';
    conditions?: import('../../../types/shared').VNCondition[];
    live?: boolean;
    liveTransition?: 'instant' | 'fade';
    liveTransitionDuration?: number;
    liveEffects?: import('../../../types/shared').VNLiveEffect[];
    liveReplay?: 'restart' | 'pause' | 'once';
    __replayNonce?: number;
}

export interface ButtonOverlay extends ClickFeedbackPolicy {
    instanceId?: string;
    id: VNID;
    layer?: number;
    parallaxDepth?: number;
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    anchorX: number;
    anchorY: number;
    backgroundColor: string;
    textColor: string;
    fontSize: number;
    fontWeight: 'normal' | 'bold';
    textAlign?: 'left' | 'center' | 'right';
    paddingX?: number;
    borderRadius: number;
    opacity: number;
    imageUrl: string | null;
    hoverImageUrl: string | null;
    imageSizing?: 'box';
    onClick: import('../../../types/shared').VNUIAction;
    actions?: import('../../../types/shared').VNUIAction[];
    clickSound: VNID | null;
    waitForClick?: boolean;
    quickMenuMode?: boolean;
    transition?: VNTransition;
    duration?: number;
    action?: 'show' | 'hide';
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    conditions?: import('../../../types/shared').VNCondition[];
    live?: boolean;
    liveTransition?: 'instant' | 'fade';
    liveTransitionDuration?: number;
    liveEffects?: import('../../../types/shared').VNLiveEffect[];
    removeAfterClick?: boolean;
    pickUpOnceId?: VNID | null;
    giveItemId?: VNID | null;
    giveQuantity?: number;
    draggable?: boolean;
    dragItemId?: VNID | null;
    contentBox?: import('../../../types').VNContentBox;    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: { type: 'image' | 'video'; id: string } | null;
}

export interface HotSpotOverlay extends ClickFeedbackPolicy {
    arrival?: import('../../../features/player-controls/types').ArrivalTrigger;
    follow?: import('../../../features/player-controls/types').VisualTarget;
    followSize?: number;
    controlOwner?: {kind:'scene'|'screen';id:string};
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    id: VNID;
    commandId: VNID;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    shape: 'rect' | 'circle' | 'poly';
    points?: number[];
    trigger: 'click' | 'hover' | 'drag-drop' | 'arrival';
    actions: import('../../../types/shared').VNUIAction[];
    conditions?: import('../../../types/shared').VNCondition[];
    acceptedTag?: string;
    highlightColor?: string;
    visible?: boolean;
    visibleOpacity?: number;
    advanceOnTrigger?: boolean;
    layer?: number;    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: { type: 'image' | 'video'; id: string } | null;
}

export interface StageCharacterTransition {
    type: VNTransition;
    duration: number;
    startPosition?: VNPosition;
    endPosition?: VNPosition;
    action: 'show' | 'hide';
}

export interface StageCharacterState {
    characterPlacement?: import('../../../features/character-actions/runtime').RuntimeCharacterPlacement;
    characterMotion?: import('../../../features/character-actions/runtime').CharacterMotion;
    controlContentBox?: import('../../../types').VNContentBox;
    controlInstanceId?: string;
    controlCharacterId?: string;
    controlOwner?: {kind:'scene'|'screen';id:string};
    charId: VNID;
    layer?: number;
    parallaxDepth?: number;
    position: VNPosition;
    imageUrls: string[];
    videoUrls?: string[];
    isVideo?: boolean;
    videoLoop?: boolean;
    videoTrims?: Array<{ start?: number; end?: number }>;
    imageBoxes?: Array<import('../../../features/character/types').VNLayerBox | null>;
    videoBoxes?: Array<import('../../../features/character/types').VNLayerBox | null>;
    imageZs?: number[];
    videoZs?: number[];
    transition: StageCharacterTransition | null;
    expressionId?: VNID;
    layerVariableBindings?: Record<VNID, VNID>;
    visualEffects?: VNCharacterVisualEffect[];
    sourceCommandId?: string;
    scale?: number;
    inverted?: boolean;
    rotation?: number;
    flipY?: boolean;
    conditions?: import('../../../types/shared').VNCondition[];
    live?: boolean;
    liveTransition?: 'instant' | 'fade';
    liveTransitionDuration?: number;
    liveEffects?: import('../../../types/shared').VNLiveEffect[];
    layerSelections?: Record<VNID, VNID | null>;
    poseId?: VNID;
    activeManualAnimationId?: VNID | null;
    activeManualAnimationRun?: number;
    activeManualAnimationHold?: boolean;
    movementStopped?: boolean;
    movementSpeed?: number;
    movementSpeedFor?: { percent: number; remainingMs: number };
    renderKey?: string;
    speedAnimates?: boolean;
    animationSpeed?: number;
    animationSpeedFor?: { percent: number; remainingMs: number };
    animationSpeeds?: Record<string, number>;
    animationSpeedsFor?: Record<string, { percent: number; remainingMs: number }>;
    animationRolls?: Record<VNID, boolean>;
    grade?: ColorGradeState;
    animBaseImageUrls?: string[];
}

export interface BackgroundLayer {
    commandId: VNID;
    conditions?: import('../../../types/shared').VNCondition[];
    url: string | null;
    color?: string;
    isVideo?: boolean;
    loop?: boolean;
    trimStart?: number;
    trimEnd?: number;
    parallaxDepth?: number;
    layer?: number;
}

export interface BackgroundStackPlane {
    commandId: VNID;
    url: string | null;
    color?: string;
    isVideo?: boolean;
    loop?: boolean;
    trimStart?: number;
    trimEnd?: number;
    parallaxDepth?: number;
    layer?: number;
    transition?: string;
    duration?: number;
}

export interface StageState {
    carries?: StageCarry[];
    backgroundUrl: string | null;
    backgroundIsVideo?: boolean;
    backgroundLoop?: boolean;
    backgroundTrimStart?: number;
    backgroundTrimEnd?: number;
    backgroundColor?: string;
    backgroundParallaxDepth?: number;
    backgroundLayer?: number;
    backgroundLayers?: BackgroundLayer[];
    backgroundStack?: BackgroundStackPlane[];
    characters: Record<VNID, StageCharacterState>;
    textOverlays: TextOverlay[];
    imageOverlays: ImageOverlay[];
    buttonOverlays: ButtonOverlay[];
    lights?: VNLight[];
    lightsAbove?: boolean;
    lightsTouch?: { strength: number; reach: number } | null;
    lightsBrightnessVariableId?: VNID | null;
    lightsStyle?: 'enhanced' | null;
    hotSpotOverlays?: HotSpotOverlay[];
    movieOverlays?: Array<{
        controlOwner?: {kind:'scene'|'screen';id:string};
        controlInstanceId?: string;
        url: string;
        loop: boolean;
        trimStart?: number;
        trimEnd?: number;
        holdLastFrame?: boolean;
        transition?: string;
        transitionDuration?: number;
        layer?: number;
        commandId?: string;
        exiting?: boolean;
        parallaxDepth?: number;
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        opacity?: number;
        objectFit?: 'cover' | 'contain' | 'fill' | 'custom';
        conditions?: import('../../../types/shared').VNCondition[];
        live?: boolean;
        liveReplay?: 'restart' | 'pause';
        liveTransition?: 'instant' | 'fade';
        liveTransitionDuration?: number;
        liveEffects?: import('../../../types/shared').VNLiveEffect[];
    }>;
    screen: {
        shake: { active: boolean; intensity: number };
        tint: string;
        tintOpacity?: number;
        tintOpacityVariableId?: VNID | null;
    backgroundGrade?: ColorGradeState;
    sceneGrade?: ColorGradeState;
        zoom: number;
        panX: number;
        panY: number;
        transitionDuration: number;
        overlayEffects: VNScreenOverlayEffect[];
    };
    particleEffects: Record<string, {
        instanceId?: string;
        remainingMs?: number;
        fadeRemainingMs?: number;
        fadeOutStartedAt?: number;
        tag: string;
        config: VNParticleConfig;
        owner?: {kind: 'scene' | 'screen'; id: string};
        startTime: number;
        duration: number;
        varBindings?: { emitRate?: VNID | null; wind?: VNID | null; gravity?: VNID | null; opacity?: VNID | null };
        fadingOut?: boolean;
        fadeOutDuration?: number;
    }>;
}

export interface MusicState {
    audioId: VNID | null;
    loop: boolean;
    currentTime: number;
    isPlaying: boolean;
    volume?: number;
    adjust?: import('../../../features/scene/types').VNAudioAdjust;
}

export interface PlayerState {
    pendingUIActions?: import('../runtime/closeScreenTarget').QueuedUIAction[];
    mode: 'menu' | 'playing' | 'paused';
    currentSceneId: VNID;
    currentCommands: VNCommand[];
    currentIndex: number;
    commandStack: Array<{
        sceneId: VNID;
        commands: VNCommand[];
        index: number;
        commonEventId?: VNID;
        pendingUIActions?: import('../runtime/closeScreenTarget').QueuedUIAction[];
        eventOwnerScreenId?: VNID;
        resumeDialogue?: PlayerState['uiState']['dialogue'];
        savedVariables?: Record<VNID, string | number | boolean>;
        clearedVariables?: VNID[];
        resumeWaitingForInput?: boolean;
        resumeHeld?: boolean;
        underScreens?: VNID[];
    }>;
    variables: Record<VNID, string | number | boolean>;
    stageState: StageState;
    musicState: MusicState;
    inventorySlots?: (VNID | null)[];
    selectedItemId?: VNID | null;
    selectedElementId?: VNID | null;
    pickedUpItems?: VNID[];
    uiPaletteOverride?: Record<string, string> | null;
    history: HistoryEntry[];
    keptAnswers?: KeptAnswer[];
    uiState: {
        dialogue: {
            characterName: string;
            characterColor: string;
            characterId: VNID | null;
            text: string;
            voiceAudioId?: VNID | null;
            textEffect?: VNDialogueTextEffect;
            textEffects?: import('../../../features/dialogue-effects/model').TextEffectStack;
            textEffectGroups?: import('../../../features/dialogue-effects/groups').TextEffectGroups;
            textEffectKey?: string;
            nameEffectSpans?: Array<{ start: number; end: number; effect: string; intensity?: number }>;
            nameTextEffect?: VNDialogueTextEffect;
            nameTextEffects?: import('../../../features/dialogue-effects/model').TextEffectStack;
            textboxThemeId?: VNID | null;
            thought?: boolean;
            keepOnScreen?: boolean;
            textSpeed?: number;
            timeLimit?: number;
            timeLimitLocked?: boolean;
            showTimer?: boolean;
            appendRevealFrom?: number;
            appendPauseMs?: number;
            groupStartIndex?: number;
            blip?: import('../../../features/character/types').VNTypingBlip | null;
            noPunctuationPauses?: boolean;
            lineId?: string;
        } | null;
        keptDialogue?: Array<NonNullable<PlayerState['uiState']['dialogue']> & { sceneId?: string }>;
        choices: ChoiceOption[] | null;
        choiceLayout?: 'vertical' | 'horizontal' | 'free';
        choiceTimeLimit?: number;
        choiceShowTimer?: boolean;
        choiceTimeoutBehavior?: 'option' | 'actions';
        choiceTimeoutOptionId?: VNID;
        choiceTimeoutActions?: import('../../../types/shared').VNUIAction[];
        textInput: {
            variableId: VNID;
            prompt: string;
            placeholder: string;
            maxLength: number;
            defaultValue?: string;
        } | null;
        movieUrl: string | null;
        movieMissing?: boolean;
        movieFailureBehavior?: 'continue';
        movieWaitsForCompletion?: boolean;
        movieInstanceId?: string;
        movieCommandId?: VNID;
        movieLoop?: boolean;
        movieTrimStart?: number;
        movieTrimEnd?: number;
        movieHoldLastFrame?: boolean;
        movieTransition?: string;
        movieTransitionDuration?: number;
        movieBlockInput?: boolean;
        movieExiting?: boolean;
        isWaitingForInput: boolean;
        isTransitioning: boolean;
        transitionElement: React.ReactNode | null;
        arrivingBackground?: { commandId: VNID; stage: Partial<StageState> };
        flash: { color: string, duration: number } | null;
        showHistory: boolean;
        screenSceneId: VNID | null;
        isSkipping: boolean;
        mapOverlay?: { mapId: VNID; allowCancel?: boolean; fromCommand?: boolean; commandId?: VNID } | null;
        miniGameOverlay?: { gameId: VNID; fromCommand?: boolean; commandId?: VNID; instanceId?: number } | null;
        phone?: {
            open: boolean;
            messages: PhoneMessage[];
            waiting?: boolean;
            waitingCommandId?: VNID;
            pendingChoices?: ChoiceOption[];
            waitingChat?: string;
            chatReplies?: Record<string, PhoneReply[]>;
            answering?: PhoneAnswering[];
            closeAsked?: boolean;
            holdDepth?: number;
            pendingReplies?: PhoneReply[];
            view?: PhoneAppId;
            activeContactId?: VNID | null;
            outgoingCall?: { contactId: VNID } | null;
            notification?: PhoneNotification | null;
            typing?: { senderId: VNID | 'player';  chat?: string } | null;
            incomingCall?: PhoneIncomingCallState | null;
            activeCall?: PhoneActiveCallState | null;
            callLog?: PhoneCallLogEntry[];
            unread?: boolean;
            cameraRoll?: PhoneCameraRollEntry[];
            wallpaperId?: VNID | null;
            notifications?: PhoneNotificationEntry[];
            threadLastRead?: Record<string, number>;
            playedConversations?: VNID[];
            activeTextConvo?: PhoneActiveTextState | null;
            chatToBegin?: VNID;
            groupNames?: Record<string, string>;
            groupMembers?: Record<string, string[]>;
        } | null;
    };
}

export type PhoneAppId = 'home' | 'chat' | 'history' | 'contacts' | 'gallery' | 'map' | 'settings' | 'call';

export interface PhoneAnswering {
    run: string;
    id: VNID;
    chat: string;
    followUps: PhoneFollowUp[];
    commandId?: VNID;
    opened?: boolean;
    sceneId?: VNID;
}

export interface PhoneMessage {
    id: VNID;
    senderId: VNID | 'player';
    text: string;
    portrait?: PhonePortraitSource;
    contactId?: VNID;
    image?: { type: 'image' | 'video'; id: VNID } | null;
    system?: boolean;
}

export interface PhoneCameraRollEntry {
    id: VNID;
    image: { type: 'image' | 'video'; id: VNID };
    senderId?: VNID | 'player';
    contactId?: VNID;
    caption?: string;
    order: number;
}

export interface PhoneNotification {
    senderId?: VNID | 'player';
    text: string;
    portrait?: PhonePortraitSource;
    visible: boolean;
    title?: string;
    icon?: string;
    iconImage?: { type: 'image'; id: VNID } | null;
    tapActions?: any[];
    chatGroupId?: VNID;
}

export interface PhoneNotificationEntry {
    id: VNID;
    title?: string;
    text: string;
    icon?: string;
    iconImage?: { type: 'image'; id: VNID } | null;
    portrait?: PhonePortraitSource;
    senderId?: VNID | 'player';
    chatGroupId?: VNID;
    read?: boolean;
    tapActions?: any[];
    order: number;
}

export interface PhoneIncomingCallState {
    callerId: VNID | 'player';
    portrait?: PhonePortraitSource;
    phase: 'ringing' | 'ended';
    modal?: boolean;
    cmd?: PhoneIncomingCallCommand;
}

export interface PhoneCallLogEntry {
    id: VNID;
    callerId: VNID | 'player';
    status: 'accepted' | 'declined' | 'missed';
    portrait?: PhonePortraitSource;
    order: number;
    direction?: 'incoming' | 'outgoing';
    durationMs?: number;
}

export interface PhoneActiveCallState {
    contactId: VNID | 'player';
    direction: 'incoming' | 'outgoing';
    portrait?: PhonePortraitSource;
    phase: 'dialing' | 'active' | 'ended';
    conversation?: PhoneCallConversation;
    lineIndex: number;
    queue?: PhoneFollowUp[];
    transcript: PhoneMessage[];
    pendingReplies?: PhoneReply[];
    nextReplies?: PhoneReply[];
    phoneBefore?: { open: boolean; view?: NonNullable<PlayerState['uiState']['phone']>['view'] };
    hidden?: boolean;
    elapsedMs: number;
    blocking?: boolean;
    commandId?: VNID;
    holdDepth?: number;
}

export interface PhoneActiveTextState {
    contactId: VNID;
    conversation: PhoneCallConversation;
    lineIndex: number;
    entryId?: VNID;
}

export interface GameStateSave {
    timestamp: number;
    sceneName: string;
    screenshot?: string;
    artPaths?: Record<string, string[]>;
    playerStateData: {
        currentSceneId: VNID;
        currentCommands: VNCommand[];
        currentIndex: number;
        commandStack: Array<{sceneId: VNID, commands: VNCommand[], index: number}>;
        variables: Record<VNID, string | number | boolean>;
        stageState: StageState;
        musicState: MusicState;
        phone?: PlayerState['uiState']['phone'];
    }
}

export interface KeptAnswer { commandId: VNID; choiceId?: VNID; value?: string }

export interface HistoryEntry {
    answered?: boolean;
    commandId?: VNID;
    actionDialogue?: { requestId: string; actionId: string; owner: import('../../../features/player-controls/types').RuntimeOwner };
    runtimeSnapshot?: any;
    timestamp: number;
    type: 'dialogue' | 'choice' | 'textInput';
    characterName?: string;
    characterColor?: string;
    text: string;
    displayText?: string;
    choiceText?: string;
    inputValue?: string;
    sceneId?: VNID;
    commandIndex?: number;
    choiceOption?: ChoiceOption;
    variableId?: VNID;
    stageSnapshot?: StageState;
    variablesSnapshot?: Record<VNID, string | number | boolean>;
    musicSnapshot?: MusicState;
    commandsSnapshot?: VNCommand[];
    commandStackSnapshot?: PlayerState['commandStack'];
}

export interface GameSettings extends importFeedbackPreferences { 
    textSpeed: number;
    musicVolume: number;
    sfxVolume: number;
    voiceVolume: number;
    ambientVolume: number;
    enableSkip: boolean;
    skipReadOnly?: boolean;
    autoAdvance: boolean;
    autoAdvanceDelay: number;
    fullscreen?: boolean;
    textboxOpacity?: number;
    textSize?: number;
    easyMiniGames?: boolean;
    skipMiniGames?: boolean;
}

export const defaultSettings: GameSettings = {
    textSpeed: 50,
    musicVolume: 0.8,
    sfxVolume: 0.8,
    voiceVolume: 0.8,
    ambientVolume: 0.8,
    enableSkip: true,
    autoAdvance: false,
    autoAdvanceDelay: 3,
    fullscreen: false,
};

export interface StageCarry {
    carried: import('../../../features/player-controls/types').VisualTarget;
    carrier: import('../../../features/player-controls/types').VisualTarget;
    x: number;
    y: number;
}
