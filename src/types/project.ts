import { VNID } from './';
import { VNBackground, VNImage, VNAudio, VNVideo } from '../features/assets/types';
import { VNCharacter, VNTextboxTheme } from '../features/character/types';
import { VNScene, VNAct, VNCustomTransition } from '../features/scene/types';
import { VNProjectUI, VNUIScreen, VNFontSettings } from '../features/ui/types';
import { VNVariable, VNVariableFolder } from '../features/variables/types';
import { VNScript } from './scripting';
import { VNCommonEvent } from './commonEvents';
import { PluginRegistryEntry, VNPlugin } from './plugins';
import { VNItem, VNItemCollection } from '../features/items/types';
import { VNStat } from '../features/stats/types';
import { VNMiniGameConfig, VNArtPalette } from './miniGames';

export * from './miniGames';

export interface VNGradeLayer {
    enabled: boolean;
    tint: string;
    tintOpacity: number;
    brightness: number;
    saturation: number;
}

export interface VNDayNightPhase {
    id: VNID;
    name: string;
    atHour: number;
    background: VNGradeLayer;
    sprites: VNGradeLayer;
}

export interface VNDayNightCycle {
    enabled: boolean;
    timeVariableId?: VNID;
    autoAdvance?: { enabled: boolean; secondsPerHour: number; clockMode?: 'foreground-v1' };
    phases: VNDayNightPhase[];
}

export interface VNProjectFont {
    id: VNID;
    name: string;
    fontFamily: string;
    fontUrl: string;
    fileName?: string;
}

export interface CGGalleryEntry {
    id: VNID;
    name: string;
    assetId: VNID | null;
    thumbnailAssetId?: VNID | null;
    unlockable: boolean;
    unlockVariableId?: VNID | null;
    category?: string;
    order?: number;
}

export interface CGGalleryConfig {
    entries: Record<VNID, CGGalleryEntry>;
    unlockScope: 'global' | 'per-save';
    columns: number;
    lockedPlaceholderAssetId?: VNID | null;
    viewerBackgroundColor?: string;
}

export interface ChapterEntry {
    id: VNID;
    name: string;
    sceneId: VNID | null;
    thumbnailAssetId?: VNID | null;
    description?: string;
    availability: 'always' | 'whenReached' | 'condition';
    unlockVariableId?: VNID | null;
    conditions?: import('./shared').VNCondition[];
    defaultVariables?: Record<VNID, string | number | boolean>;
    order: number;
}

export interface ChaptersConfig {
    entries: Record<VNID, ChapterEntry>;
}

export interface MusicGalleryEntry {
    id: VNID;
    name: string;
    audioId: VNID | null;
    artworkAssetId?: VNID | null;
    artist?: string;
    unlockable: boolean;
    unlockVariableId?: VNID | null;
    category?: string;
    order?: number;
}

export interface MusicGalleryConfig {
    entries: Record<VNID, MusicGalleryEntry>;
    defaultArtworkAssetId?: VNID | null;
}

export interface VNMapLocation {
    id: VNID;
    name: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    markerStyle?: 'icon' | 'image' | 'region';
    builtinIcon?: string;
    markerImage?: { type: 'image'|'video'; id: VNID } | null;
    label?: string;
    labelFont?: VNFontSettings;
    showLabel?: boolean;
    labelImage?: { type: 'image'|'video'; id: VNID } | null;
    targetSceneId?: VNID | null;
    actions?: any[];
    conditions?: any[];
    lockedAppearance?: 'hidden' | 'dimmed' | 'lockedIcon';
    lockedLabel?: string;
}

export interface VNFlowMapLayout {
    nodes?: Record<string, { x: number; y: number; color?: string }>;
}

export interface VNMapConfig {
    coordinateSpace?: 'game-frame';
    travelLabel?: string;
    cancelLabel?: string;
    id: VNID;
    name: string;
    backgroundImage: { type: 'image' | 'video'; id: VNID } | null;
    locations: VNMapLocation[];
    markerColor?: string;
    markerSize?: number;
    labelFont?: VNFontSettings;
    confirmTravel?: boolean;
    confirmText?: string;
    allowZoom?: boolean;
    maxZoom?: number;
}

export interface VNStoryBibleSubsection {
    id: VNID;
    name: string;
    content: string;
}
export interface VNStoryBibleSection {
    id: VNID;
    name: string;
    content: string;
    subsections: VNStoryBibleSubsection[];
}

export interface VNGlossaryEntry {
    id: VNID;
    term: string;
    alternatives?: string[];
    caseSensitive?: boolean;
    title?: string;
    description?: string;
    extra?: string;
    color?: string;
    enabled?: boolean;
}
export interface VNGlossarySettings {
    enabled?: boolean;
    defaultColor?: string;
    highlightStyle?: 'color' | 'glow' | 'underline';
}

export interface VNLanguage {
    code: string;
    name: string;
    enabled: boolean;
}

export interface VNTranslatedString {
    text: string;
    origin?: 'human' | 'machine';
    needsReview?: boolean;
    sourceHash?: string;
}

export interface VNLocalization {
    sourceLanguage: string;
    languages: VNLanguage[];
    strings: Record<string, Record<string, VNTranslatedString>>;
    assetOverrides?: Record<string, Record<VNID, VNID>>;
    showLanguageScreen?: 'firstRun' | 'everyBoot' | 'never';
    autoDetectLanguage?: boolean;
}

export interface VNProject {
    playerControls?: import('../features/player-controls/types').PlayerControls;
    controlVisuals?: Record<VNID, import('../features/player-controls/types').ControlVisual>;
    particleEffects?: Record<VNID, import('../features/player-controls/types').ParticleRecipe>;
    runtimeRules?: 'consistent-v1';
    renderingRules?: 'authored-v1';
    systemsRules?: 'checked-v1';
    settingsRules?: 'checked-v1';
    runtimeLifecycle?: 'restore-v1';
    persistentLoadPolicy?: 'snapshot' | 'latest';
    playerSaveThumbnail?: { mode: 'game-view' | 'scene-reference' | 'image' | 'none'; imageId?: VNID | null };
    id: VNID;
    copyOf?: import('../features/project/copyIdentity').CopyOf;
    oldArtNames?: import('../utils/builtArtNames').OldArtNames;
    title: string;
    description?: string;
    author?: string;
    version?: string;
    projectSchemaVersion?: string;
    engineVersion?: string;
    startSceneId: VNID;
    scenes: Record<VNID, VNScene>;
    characters: Record<VNID, VNCharacter>;
    backgrounds: Record<VNID, VNBackground>;
    images: Record<VNID, VNImage>;
    audio: Record<VNID, VNAudio>;
    videos: Record<VNID, VNVideo>;
    variables: Record<VNID, VNVariable>;
    fonts: Record<VNID, VNProjectFont>;
    ui: VNProjectUI;
    uiScreens: Record<VNID, VNUIScreen>;
    gameResolution?: {
        width: number;
        height: number;
        aspectRatio: string;
    };
    pixelArt?: boolean;
    cgGallery?: CGGalleryConfig;
    chapters?: ChaptersConfig;
    musicGallery?: MusicGalleryConfig;
    flowMap?: VNFlowMapLayout;
    maps?: Record<VNID, VNMapConfig>;
    miniGames?: Record<VNID, VNMiniGameConfig>;
    artPalettes?: VNArtPalette[];
    items?: Record<VNID, VNItem>;
    itemCollections?: Record<VNID, VNItemCollection>;
    stats?: Record<VNID, VNStat>;
    textboxThemes?: Record<VNID, VNTextboxTheme>;
    uiStyles?: import('../features/ui/types').VNUIStyles;
    uiThemeId?: string;
    customTransitions?: Record<VNID, VNCustomTransition>;
    storyBible?: { sections: VNStoryBibleSection[] };
    glossary?: { entries: Record<VNID, VNGlossaryEntry>; settings?: VNGlossarySettings };
    localization?: VNLocalization;
    variableFolders?: Record<VNID, VNVariableFolder>;
    acts?: Record<VNID, VNAct>;
    scripts?: Record<VNID, VNScript>;
    commonEvents?: Record<VNID, VNCommonEvent>;
    plugins?: Record<string, VNPlugin>;
    pluginRegistry?: Record<string, PluginRegistryEntry>;
    pluginStorage?: Record<string, Record<string, any>>;
    autoArrangeCharacters?: boolean;
    dayNightCycle?: VNDayNightCycle;
    buildOptions?: VNBuildOptions;
    achievements?: Record<VNID, VNAchievement>;
}

export interface VNAchievement {
    id: VNID;
    name: string;
    steamName?: string;
}

export interface VNBuildOptions {
    companyLogo?: VNCompanyLogo;
    webFullscreenButton?: boolean;
    webFullscreenCorner?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    loadingText?: string;
    retryLabel?: string;
    startErrorTitle?: string;
    initializingText?: string;
    splashContinueText?: string;
    crashTitle?: string;
    crashMessage?: string;
    crashReloadLabel?: string;
    steam?: { enabled?: boolean; appId?: string };
    desktopFullscreen?: boolean;
    shrinkAudio?: 'best' | 'smallest';
    shrinkImages?: 'lossless' | 'smallest';
    demo?: import('../features/demo/demoBuild').DemoBuildSettings;
}

export type LogoTransition = 'none' | 'fade' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'zoom' | 'wipe';
export interface VNCompanyLogo {
    enabled?: boolean;
    assetId?: VNID | null;
    backgroundColor?: string;
    fit?: 'contain' | 'cover' | 'fill';
    x?: number; y?: number; width?: number; height?: number;
    opacity?: number;
    rotation?: number;
    duration?: number;
    advance?: 'auto' | 'click';
    skippable?: boolean;
    showContinueButton?: boolean;
    continueText?: string;
    muted?: boolean;
    volume?: number;
    trimStart?: number; trimEnd?: number;
    transitionIn?: LogoTransition; transitionOut?: LogoTransition;
    transitionInDuration?: number; transitionOutDuration?: number;
    easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}
