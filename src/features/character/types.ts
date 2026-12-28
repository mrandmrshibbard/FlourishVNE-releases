import { VNID } from '../../types';
import type { VNDialogueTextEffect } from '../scene/types';
import type { UIAsset, VNFontSettings, VNBoxFrame } from '../ui/types';

export interface VNCharacterTextbox {
    dialogueBoxImage?: UIAsset | null;
    dialogueBoxBorderImage?: UIAsset | null;
    dialogueBorderPadding?: number;
    dialogueBoxColor?: string;
    dialogueBoxOpacity?: number;
    dialogueBoxBorderRadius?: number;
    dialogueBoxSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    dialogueBoxSlice?: number;
    dialogueBoxShape?: 'box' | 'speech' | 'thought';
    dialogueBoxPlacement?: 'speaker' | 'custom';
    dialogueBoxRect?: { x: number; y: number; w: number; h: number };
    nameboxImage?: UIAsset | null;
    nameboxColor?: string;
    nameboxOpacity?: number;
    nameboxBorderRadius?: number;
    nameboxSizeMode?: 'stretch' | 'contain' | 'cover' | 'nine-slice';
    nameboxPadding?: number;
    nameboxHorizontalPadding?: number;
    dialogueBoxFrame?: VNBoxFrame;
    nameboxFrame?: VNBoxFrame;
    dialogueTextFont?: VNFontSettings;
    dialogueNameFont?: VNFontSettings;
}

export interface VNTextboxTheme extends VNCharacterTextbox {
    id: VNID;
    name: string;
}

export interface VNTypingBlip {
    audioId: VNID | null;
    mode?: 'letter' | 'word';
    everyN?: number;
    volume?: number;
    pitchWobble?: number;
    skipPunctuation?: boolean;
    audioAdjust?: import('../scene/types').VNAudioAdjust;
}

export interface VNPoseArt {
    imageUrl?: string;
    videoUrl?: string;
    isVideo?: boolean;
    loop?: boolean;
    trimStart?: number;
    trimEnd?: number;
}

export interface VNLayerBox {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    flipH?: boolean;
}

export interface VNLayerAsset {
    id: VNID;
    name: string;
    imageUrl?: string;
    videoUrl?: string;
    isVideo?: boolean;
    loop?: boolean;
    autoplay?: boolean;
    trimStart?: number;
    trimEnd?: number;
    poseArt?: Record<VNID, VNPoseArt>;
    box?: VNLayerBox;
    poseBoxes?: Record<VNID, VNLayerBox>;
}
export interface VNCharacterLayer {
    outfitVariableId?: VNID | null;
    id: VNID;
    name: string;
    folder?: string;
    poseId?: string;
    isBase?: boolean;
    assets: Record<VNID, VNLayerAsset>;
    box?: VNLayerBox;
    poseBoxes?: Record<VNID, VNLayerBox>;
    clipTo?: VNID[];
}
export interface VNCharacterExpression {
    id: VNID;
    name: string;
    poseId?: string;
    layerConfiguration: Record<VNID, VNID | null>;
}
export interface VNCharacterPose {
    id: VNID;
    name: string;
    baseImageUrl?: string | null;
    baseVideoUrl?: string | null;
    isBaseVideo?: boolean;
    baseVideoLoop?: boolean;
    baseVideoTrimStart?: number;
    baseVideoTrimEnd?: number;
    layerOrder?: VNID[];
    hiddenLayers?: VNID[];
}
export interface VNAnimationTrack {
    layerId: VNID;
    keys: Array<{ atMs: number; assetId: VNID | null; dx?: number; dy?: number }>;
    rotationKeys?: Array<{ atMs: number; deg: number }>;
    moveKeys?: Array<{ atMs: number; dx: number; dy: number }>;
    scaleKeys?: Array<{ atMs: number; sx: number; sy: number }>;
    fadeKeys?: Array<{ atMs: number; opacity: number }>;
    offsetX?: number;
    offsetY?: number;
    pivotX?: number;
    pivotY?: number;
}

export interface VNCharacterAnimation {
    id: VNID;
    name: string;
    poseId?: string;
    durationMs: number;
    tracks: VNAnimationTrack[];
    motionKeys?: Array<{ atMs: number; dx: number; dy: number }>;
    loop?: boolean;
    trigger?: 'manual' | 'always' | 'idle' | 'speaking';
    idleMinMs?: number;
    idleMaxMs?: number;
    chance?: number;
    untilClicked?: boolean;
    turnPlaysMin?: number;
    turnPlaysMax?: number;
    turnMsMin?: number;
    turnMsMax?: number;
    holdStill?: boolean;
    hideRest?: boolean;
    atEnd?: 'back' | 'hold';
    clickActions?: import('../../types/shared').VNUIAction[];
    clickMode?: 'instead' | 'also';
    speedMin?: number;
    speedMax?: number;
    effects?: VNAnimationEffect[];
    conditions?: import('../../types/shared').VNCondition[];
}

export interface VNAnimationEffect {
    id: VNID;
    kind: 'particles' | 'sound' | 'variable';
    when: 'start' | 'end' | 'both' | 'loop' | 'begin';
    particleEffectId?: VNID;
    count?: number;
    x?: number;
    y?: number;
    spreadX?: number;
    spreadY?: number;
    audioId?: VNID;
    volume?: number;
    action?: import('../../types/shared').SetVariableAction;
}

export interface VNCharacter {
    id: VNID;
    folder?: string;
    startPoseId?: VNID;
    animationSpeed?: number;
    name: string;
    color: string;
    fontFamily?: string;
    fontUrl?: string;
    fontSize?: number;
    fontWeight?: 'normal' | 'bold';
    fontItalic?: boolean;
    baseImageUrl?: string | null;
    baseVideoUrl?: string | null;
    isBaseVideo?: boolean;
    baseVideoLoop?: boolean;
    baseVideoTrimStart?: number;
    baseVideoTrimEnd?: number;
    layers: Record<VNID, VNCharacterLayer>;
    expressions: Record<VNID, VNCharacterExpression>;
    groundShadow?: import('../lighting/characterLighting').VNGroundShadow;
    unlit?: boolean;
    poses?: Record<VNID, VNCharacterPose>;
    animations?: Record<VNID, VNCharacterAnimation>;
    textEffect?: VNDialogueTextEffect;
    textEffects?: import('../dialogue-effects/model').TextEffectStack;
    nameTextEffect?: VNDialogueTextEffect;
    nameTextEffects?: import('../dialogue-effects/model').TextEffectStack;
    nameTextEffectGroups?: import('../dialogue-effects/groups').TextEffectGroups;
    defaultVoiceId?: VNID | null;
    typingBlip?: VNTypingBlip;
    phoneRingtoneAudioId?: VNID | null;
    textbox?: VNCharacterTextbox;
    textboxThemeId?: VNID;
    dialogueTextColorMode?: 'off' | 'character' | 'custom';
    dialogueTextColor?: string;
    variables?: VNCharacterVariableLink[];
}

export interface VNCharacterVariableLink {
    variableId: VNID;
    onPickValue?: string | number | boolean;
}
