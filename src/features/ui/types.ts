import type { ClickFeedbackPolicy as importClickFeedbackPolicy } from '../pointer-feedback/model';
import { VNID, VNContentBox } from '../../types';
import type { VNScreenOverlayEffect } from '../../types';
import { VNCondition, VNConditionOperator, VNUIAction, VNTextAlign, VNVAlign, VNParallaxSettings, VNTextScroll } from '../../types/shared';

import { VNTextShadow, VNTextGradient, VNTextBorder, draggableImageElementRegion } from '../scene/types';
import type { PhoneCallConversation, PhoneConversationEntry } from '../scene/types';
import type { VNCharacterTextbox } from '../character/types';

export interface VNReactiveTextboxState extends VNCharacterTextbox {
    id: VNID;
    name?: string;
    conditions: VNCondition[];
    hideNamebox?: boolean;
    transitionMs?: number;
}

export interface VNReactiveQuickMenuState {
    id: VNID;
    name?: string;
    conditions: VNCondition[];
    color?: string;
    opacity?: number;
    hide?: boolean;
    transitionMs?: number;
}

export interface VNBoxFrame {
    radius?: number;
    borderWidth?: number;
    borderColor?: string;
    borderStyle?: 'solid' | 'dashed' | 'dotted' | 'double';
    shadow?: { x: number; y: number; blur: number; color: string };
    gradient?: { to: string; angle: number };
}

export interface VNFontSettings {
    family: string;
    size: number;
    color: string;
    weight: 'normal' | 'bold';
    italic: boolean;
    align?: 'left' | 'center' | 'right';
    letterSpacing?: number;
    textShadow?: VNTextShadow;
    textGradient?: VNTextGradient;
    textBorder?: VNTextBorder;
}

export interface VNDefaultGameSettings {
    textSpeed: number;
    musicVolume: number;
    sfxVolume: number;
    voiceVolume: number;
    ambientVolume: number;
    enableSkip: boolean;
    skipReadOnly?: boolean;
    autoAdvance: boolean;
    autoAdvanceDelay: number;
}

export type QuickMenuButtonKey =
    | 'skipBackward' | 'log' | 'autoAdvance' | 'skipForward' | 'save' | 'load'
    | 'hide'
    | 'quickSave' | 'quickLoad';

export interface QuickMenuButtonConfig extends importClickFeedbackPolicy {
    image?: { type: 'image' | 'video'; id: VNID } | null;
    hoverImage?: { type: 'image' | 'video'; id: VNID } | null;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    fitToContent?: boolean;
    backgroundColor?: string;
    hoverBackgroundColor?: string;
    textColor?: string;
    borderRadius?: number;
    opacity?: number;
    fontSize?: number;
    label?: string;
    tooltip?: string;
    action?: VNUIAction;
}

export interface QuickMenuCustomButton extends QuickMenuButtonConfig {
    id: VNID;
    label: string;
    show?: boolean;
}

export interface PhonePortraitSource {
    mode?: 'base' | 'expression' | 'custom';
    expressionId?: VNID;
    hideBase?: boolean;
    customImage?: { type: 'image' | 'video'; id: VNID } | null;
}

export interface PhoneButtonConfig {
    id: VNID;
    label?: string;
    builtinIcon?: string;
    iconImage?: { type: 'image' | 'video'; id: VNID } | null;
    appId?: string;
    action?: VNUIAction;
    conditions?: VNCondition[];
    show?: boolean;
    x?: number; y?: number; width?: number; height?: number;
}

export interface PhoneContact {
    id: VNID;
    characterId: VNID;
    displayName?: string;
    avatar?: PhonePortraitSource;
    statusText?: string;
    conditions?: VNCondition[];
    pinned?: boolean;
    callAction?: VNUIAction;
    callConversation?: PhoneCallConversation;
    callConversations?: PhoneConversationEntry[];
    textConversations?: PhoneConversationEntry[];
    hideCall?: boolean;
    hideMessage?: boolean;
    chatBackground?: { type: 'image' | 'video'; id: VNID } | null;
}

export interface PhoneGroupChat {
    id: VNID;
    name: string;
    memberIds: VNID[];
    picture?: { type: 'image'; id: VNID } | null;
    conditions?: VNCondition[];
    pinned?: boolean;
    textConversations?: PhoneConversationEntry[];
    chatBackground?: { type: 'image' | 'video'; id: VNID } | null;
}

export interface VNProjectUI {
    pointerFeedback?: import('../player-controls/types').PointerFeedback;
    playerControls?: {
        savePageLabel?: string; historyCountLabel?: string; inputConfirmLabel?: string;
        galleryCloseLabel?: string; galleryPreviousLabel?: string; galleryNextLabel?: string;
        galleryCloseHint?: string; timerPrefix?: string;
        quickSavedLabel?: string; quickLoadEmptyLabel?: string;
        quickSaveFailedLabel?: string;
        saveBlockedLabel?: string;
        keyboardDoneLabel?: string;
        galleryControlInset?: number; galleryControlSize?: number;
        galleryControlColor?: string; galleryControlBackground?: string;
        timerFontSize?: number; timerColor?: string; timerFontFamily?: string;
    };
    saving?: { when?: 'calm' | 'conditions' | 'never'; conditions?: VNCondition[]; onSaveScreens?: boolean };
    goingBack?: { when?: 'always' | 'keep' | 'answers' | 'conditions' | 'never'; conditions?: VNCondition[] };
    titleScreenId: VNID | null;
    settingsScreenId: VNID | null;
    saveScreenId: VNID | null;
    loadScreenId: VNID | null;
    pauseScreenId: VNID | null;
    gameHudScreenId: VNID | null;
    languageScreenId?: VNID | null;
    playerCharacterVarId?: VNID | null;
    playerCharacterNameVarId?: VNID | null;
    characterCreatorScreenId?: VNID | null;
    cursors?: {
        normal?: VNCursorSlot;
        hand?: VNCursorSlot;
        drag?: VNCursorSlot;
        dialogueAdvance?: 'hand' | 'arrow';
        choices?: 'hand' | 'arrow';
    };
    dialogueBoxImage: UIAsset | null;
    dialogueBoxBorderImage: UIAsset | null;
    dialogueBorderPadding?: number;
    dialogueBoxWidth?: number;
    dialogueBoxHeight?: number;
    dialogueBoxBottomMargin?: number;
    dialogueBoxPadding?: number;
    dialogueBoxSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    dialogueBoxSlice?: number;
    dialogueBoxColor?: string;
    dialogueBoxOpacity?: number;
    dialogueBoxBorderRadius?: number;
    dialogueBoxShape?: 'box' | 'speech' | 'thought';
    dialogueBoxFrame?: VNBoxFrame;
    nameboxFrame?: VNBoxFrame;
    nameboxImage?: UIAsset | null;
    nameboxColor?: string;
    nameboxOpacity?: number;
    nameboxPadding?: number;
    nameboxHorizontalPadding?: number;
    nameboxBorderRadius?: number;
    nameboxOffsetX?: number;
    nameboxOffsetY?: number;
    nameboxSizeMode?: 'stretch' | 'contain' | 'cover' | 'nine-slice';
    dialogueReactiveStates?: VNReactiveTextboxState[];
    quickMenuReactiveStates?: VNReactiveQuickMenuState[];
    speakerEmphasisEnabled?: boolean;
    speakerEmphasisDim?: number;
    speakerEmphasisScale?: number;
    dialogueRevealHighlight?: {
        enabled?: boolean;
        style?: 'color' | 'glow' | 'underline';
        color?: string;
        useSpeakerColor?: boolean;
        syncToVoice?: boolean;
    };
    voicePacedText?: boolean;
    dialogueNameMentions?: {
        enabled?: boolean;
        useColor?: boolean;
        useFont?: boolean;
        bold?: boolean;
    };
    dialoguePunctuationPacing?: {
        enabled?: boolean;
        commaMs?: number;
        sentenceMs?: number;
        ellipsisMs?: number;
    };
    choiceButtonImage: UIAsset | null;
    choiceButtonBorderImage: UIAsset | null;
    choiceBorderPadding?: number;
    choiceButtonWidth?: number;
    choiceButtonHeight?: number;
    choiceButtonPadding?: number;
    choiceButtonSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    choiceButtonSlice?: number;
    choiceButtonColor?: string;
    choiceButtonOpacity?: number;
    choiceButtonBorderRadius?: number;
    choiceButtonFrame?: VNBoxFrame;
    choiceHoverImage?: UIAsset | null;
    choiceHoverColor?: string;
    choiceHoverTextColor?: string;
    choiceButtonsFullSize?: boolean;
    choiceLayout?: 'vertical' | 'horizontal' | 'free';
    choiceOptionRects?: Array<{ x: number; y: number; width: number; height: number }>;
    inputBoxImage: UIAsset | null;
    inputBoxBorderImage: UIAsset | null;
    inputBorderPadding?: number;
    inputBoxWidth?: number;
    inputBoxPadding?: number;
    inputBoxSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    inputBoxSlice?: number;
    inputBoxColor?: string;
    inputBoxOpacity?: number;
    inputBoxBorderRadius?: number;
    inputBoxFrame?: VNBoxFrame;
    inputSubmitLabel?: string;
    inputSubmitColor?: string;
    inputSubmitBorderRadius?: number;
    inputSubmitImage?: UIAsset | null;
    inputSubmitSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    inputSubmitSlice?: number;
    inputSubmitHoverImage?: UIAsset | null;
    inputSubmitHoverColor?: string;
    inputSubmitHoverTextColor?: string;
    inputFieldBgColor?: string;
    inputFieldBgOpacity?: number;
    inputFieldBorderColor?: string;
    inputFieldBorderRadius?: number;
    inputOverlayColor?: string;
    inputOverlayOpacity?: number;
    inputOverlayImage?: UIAsset | null;
    inputOverlayImageSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile';
    inputOverlayBlur?: number;
    inputBoxBlur?: number;
    quickMenuPosition?: 'above-dialogue' | 'above-dialogue-right' | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'hidden';
    quickMenuColor?: string;
    quickMenuOpacity?: number;
    quickMenuHoverColor?: string;
    quickMenuHoverTextColor?: string;
    quickMenuFrame?: VNBoxFrame;
    quickMenuBorderRadius?: number;
    quickMenuFloatOverDialogue?: boolean;
    quickMenuShowSkipBackward?: boolean;
    quickMenuShowLog?: boolean;
    quickMenuShowAutoAdvance?: boolean;
    quickMenuShowSkipForward?: boolean;
    quickMenuShowSave?: boolean;
    quickMenuShowLoad?: boolean;
    quickMenuShowHide?: boolean;
    quickMenuShowQuickSave?: boolean;
    quickMenuShowQuickLoad?: boolean;
    rightClickHidesTextBox?: boolean;
    quickMenuIndependentLayout?: boolean;
    quickMenuButtons?: Partial<Record<QuickMenuButtonKey, QuickMenuButtonConfig>>;
    quickMenuCustomButtons?: QuickMenuCustomButton[];
    dialogueBoxX?: number;
    dialogueBoxY?: number;
    nameboxX?: number;
    nameboxY?: number;
    dialogueTextSeparate?: boolean;
    dialogueTextX?: number;
    dialogueTextY?: number;
    dialogueTextWidth?: number;
    dialogueTextHeight?: number;
    dialogueTextFollowsBox?: boolean;
    dialogueFlow?: 'clip' | 'rise' | 'log';
    dialogueFadeTop?: number;
    dialogueFadeBottom?: number;
    dialogueLogClearOn?: 'scene' | 'never';
    dialogueLogMaxLines?: number;
    dialogueLogShowNames?: boolean;
    dialogueLogDimPast?: number;
    dialogueLogSpacing?: number;
    nameboxWidth?: number;
    nameboxHeight?: number;
    choiceButtonX?: number;
    choiceButtonY?: number;
    inputBoxX?: number;
    inputBoxY?: number;
    inputBoxHeight?: number;
    inputBoxHeightMode?: 'auto' | 'fixed';
    dialogueBoxBlur?: number;
    nameboxBlur?: number;
    quickMenuBlur?: number;
    quickMenuFont?: VNFontSettings;
    quickMenuAutoActiveColor?: string;
    quickMenuSkipActiveColor?: string;
    historyBgColor?: string;
    historyBgOpacity?: number;
    historyBgImage?: UIAsset | null;
    historyBgSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile';
    historyBlur?: number;
    historyTitle?: string;
    historyTitleFont?: VNFontSettings;
    historyEntryFont?: VNFontSettings;
    historyRowColor?: string;
    historyChoiceRowColor?: string;
    historyInputRowColor?: string;
    historyCloseLabel?: string;
    historyCloseFont?: VNFontSettings;
    historyShowEntryCount?: boolean;
    historyEmptyText?: string;
    historyChoiceCaption?: string;
    historyInputCaption?: string;
    playbackSkipHint?: string;
    mapZoomInLabel?: string;
    mapZoomOutLabel?: string;
    mapZoomResetLabel?: string;
    miniGameStepLabel?: string;
    miniGameTapToStart?: string;
    miniGameTapToContinue?: string;
    miniGameQtePrompt?: string;
    miniGameHoldText?: string;
    miniGameMashText?: string;
    miniGameRetryText?: string;
    miniGameRestartText?: string;
    miniGameUnavailableText?: string;
    advanceIndicatorStyle?: 'glyph' | 'image' | 'none';
    advanceIndicatorGlyph?: string;
    advanceIndicatorImage?: UIAsset | null;
    advanceIndicatorColor?: string;
    advanceIndicatorSize?: number;
    advanceIndicatorPosition?: 'bottom-right' | 'bottom-center' | 'bottom-left';
    advanceIndicatorOffsetX?: number;
    advanceIndicatorOffsetY?: number;
    advanceIndicatorAnimate?: boolean;
    caretVisible?: boolean;
    caretColor?: string;
    caretBlinkSeconds?: number;
    caretStyle?: 'block' | 'line' | 'underscore';
    quickMenuX?: number;
    quickMenuY?: number;
    quickMenuWidth?: number;
    quickMenuHeight?: number;
    dialogueTextPaddingTop?: number;
    dialogueTextPaddingBottom?: number;
    dialogueTextPaddingLeft?: number;
    dialogueTextPaddingRight?: number;
    inputPromptFont: VNFontSettings;
    inputFieldFont: VNFontSettings;
    inputSubmitFont: VNFontSettings;
    dialogueNameFont: VNFontSettings;
    dialogueTextFont: VNFontSettings;
    choiceTextFont: VNFontSettings;
    defaultGameSettings?: VNDefaultGameSettings;

    confirmDialogs?: VNConfirmDialogSettings;

    phoneEnabled?: boolean;
    phoneDisabled?: boolean;
    phonePosition?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center';
    phoneX?: number; phoneY?: number; phoneWidth?: number; phoneHeight?: number;
    phoneScale?: number;
    phoneShellColor?: string;
    phoneShellImage?: { type: 'image'; id: VNID } | null;
    phoneBorderRadius?: number;
    phoneOpacity?: number;
    phoneBezelWidth?: number;
    phoneScreenColor?: string;
    phoneScreenBorderColor?: string;
    phoneShowHomeButton?: boolean;
    phoneHomeButtonColor?: string;
    phoneOpenHotkey?: string;
    phoneOnCloseBehavior?: 'resume' | 'advance' | 'banner';
    phoneWhileOpen?: 'calls' | 'wait' | 'keep';
    phoneAfterCall?: 'before' | 'close';
    phoneShowStatusBar?: boolean;
    phoneStatusBarColor?: string;
    phoneStatusIconColor?: string;
    phoneClockText?: string;
    phoneShowSignal?: boolean;
    phoneSignalBars?: number;
    phoneSignalVariableId?: VNID;
    phoneSignalColor?: string;
    phoneShowBattery?: boolean;
    phoneBatteryVariableId?: VNID;
    phoneBatteryColor?: string;
    phoneHeaderText?: string;
    phoneTitleFont?: VNFontSettings;
    phoneFont?: VNFontSettings;
    phoneIncomingBubbleColor?: string;
    phoneOutgoingBubbleColor?: string;
    phoneBubbleTextColor?: string;
    phoneShowAvatars?: boolean;
    phoneButtons?: PhoneButtonConfig[];
    phoneButtonLayout?: 'bar' | 'free' | 'grid';
    phoneButtonBarColor?: string;
    phoneButtonIconColor?: string;
    phoneButtonActiveColor?: string;
    phoneHomeGridColumns?: number;
    phoneHomeIconSize?: number;
    phoneHomeShowLabels?: boolean;
    phoneHomeLabelFont?: VNFontSettings;
    phoneHomeIconBgColor?: string;
    phoneHomeIconRadius?: number;
    phoneNotifPosition?: 'top' | 'bottom';
    phoneNotifColor?: string;
    phoneNotifTextColor?: string;
    phoneNotifFont?: VNFontSettings;
    phoneNotifSoundId?: VNID | null;
    phoneNotifAutoMs?: number;
    phoneNotifX?: number; phoneNotifY?: number;
    phoneBadgeColor?: string;
    phoneBadgeTextColor?: string;
    phoneBadgeSize?: number;
    phoneBadgeShape?: 'dot' | 'count' | 'ring' | 'square' | 'icon' | 'pulse';
    phoneBadgeIcon?: string;
    phoneBadgeLabel?: string;
    phoneBadgeLabelColor?: string;
    phoneBadgeX?: number; phoneBadgeY?: number;
    phoneTypingColor?: string;
    phoneCallBgColor?: string;
    phoneCallBgImage?: { type: 'image'; id: VNID } | null;
    phoneCallNameFont?: VNFontSettings;
    phoneCallRingtoneId?: VNID | null;
    phoneCallAcceptColor?: string;
    phoneCallAcceptLabel?: string;
    phoneCallAcceptIcon?: string;
    phoneCallAcceptImage?: { type: 'image'; id: VNID } | null;
    phoneCallDeclineColor?: string;
    phoneCallDeclineLabel?: string;
    phoneCallDeclineIcon?: string;
    phoneCallDeclineImage?: { type: 'image'; id: VNID } | null;
    phoneCallPortraitShape?: 'circle' | 'square';
    phoneCallEndLabel?: string;
    phoneCallEndColor?: string;
    phoneCallEndIcon?: string;
    phoneCallEndImage?: { type: 'image'; id: VNID } | null;
    phoneCallTimerColor?: string;
    phoneCallLineIncomingColor?: string;
    phoneCallLineOutgoingColor?: string;
    phoneCallDialingText?: string;
    phoneWallpapers?: Array<{
        id: VNID;
        name?: string;
        image: { type: 'image' | 'video'; id: VNID };
        thumbnail?: { type: 'image'; id: VNID } | null;
        conditions?: VNCondition[];
    }>;
    phoneSettingsHeader?: string;
    phoneSettingsWallpaperLabel?: string;
    phoneHomeWidgets?: Array<{
        id: VNID;
        type: 'clock' | 'text' | 'image';
        x: number; y: number; width: number; height?: number;
        text?: string;
        font?: VNFontSettings;
        color?: string;
        image?: { type: 'image' | 'video'; id: VNID } | null;
        conditions?: VNCondition[];
    }>;
    phoneMapId?: VNID | null;
    phoneMapHeader?: string;
    phoneMapTravelConditions?: VNCondition[];
    phoneMapTravelLockedText?: string;
    phoneGalleryHeader?: string;
    phoneGalleryColumns?: number;
    phoneGalleryShowCG?: boolean;
    phoneGalleryPhotosLabel?: string;
    phoneGalleryCGLabel?: string;
    phoneGalleryEmptyText?: string;
    phoneHistoryHeader?: string;
    phoneIncomingCallText?: string;
    phoneUnknownNameLabel?: string;
    phoneMissedCallLabel?: string;
    phoneUnknownCallerLabel?: string;
    phoneNewMessageTooltip?: string;
    phoneNotificationsHeader?: string;
    phoneCallsHeader?: string;
    phoneNoRecentCallsText?: string;
    phoneCallStatusMissed?: string;
    phoneCallStatusAccepted?: string;
    phoneCallStatusDeclined?: string;
    phoneNoContactsText?: string;
    phonePhotoPreviewLabel?: string;
    phoneCallEndedLabel?: string;
    phoneNoActiveCallText?: string;
    phoneDefaultWallpaperLabel?: string;
    phoneHomeTooltip?: string;
    phoneBackTooltip?: string;
    phoneHistoryRowColor?: string;
    phoneHistoryTextColor?: string;

    phoneMessagesHeader?: string;
    phoneMessagesEmptyText?: string;
    phoneMessagesNewHint?: string;

    phoneGroups?: PhoneGroupChat[];
    phoneGroupJoinedText?: string;
    phoneGroupLeftText?: string;
    phoneGroupRenamedText?: string;
    phoneGroupYouLabel?: string;

    phoneContacts?: PhoneContact[];
    phoneContactsHeader?: string;
    phoneContactRowColor?: string;
    phoneContactTextColor?: string;
    phoneContactCallLabel?: string;
    phoneContactMessageLabel?: string;

    phoneTapSoundId?: VNID;
    phoneOpenSoundId?: VNID;
    phoneCloseSoundId?: VNID;

    phoneWallpaperImage?: { type: 'image' | 'video'; id: VNID } | null;
    phoneChatBackgroundImage?: { type: 'image' | 'video'; id: VNID } | null;

    phoneContactAvatarSize?: number;
    phoneContactAvatarFit?: 'cover' | 'contain';
    phoneChatAvatarSize?: number;
    phoneChatAvatarFit?: 'cover' | 'contain';
    phoneCallPortraitSize?: number;
    phoneCallPortraitFit?: 'cover' | 'contain';
    phoneCallPortraitPosition?: string;
    phoneCallPortraitX?: number;
    phoneCallPortraitY?: number;
    phoneContactNameFont?: VNFontSettings;
    phoneContactStatusFont?: VNFontSettings;
    phoneContactsRegion?: { x: number; y: number; width: number; height: number };

    inventoryDefaultSort?: 'manual' | 'alpha' | 'category';
    inventoryDefaultHideUnowned?: boolean;
    inventoryDefaultShowNames?: boolean;
    inventoryDefaultShowQuantity?: boolean;
    inventoryDefaultColumns?: number;
    inventoryCategoryOrder?: string[];
    inventoryGroupByCategory?: boolean;
}

export interface VNConfirmVariantStyle {
    backgroundColor?: string;
    backgroundOpacity?: number;
    borderRadius?: number;
    overlayColor?: string;
    overlayImage?: UIAsset | null;
    overlayImageSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile';
    overlayBlur?: number;
    titleFont?: VNFontSettings;
    messageFont?: VNFontSettings;
    buttonFont?: VNFontSettings;
    confirmButtonColor?: string;
    cancelButtonColor?: string;
    backgroundImage?: UIAsset | null;
    backgroundSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    backgroundSlice?: number;
    borderImage?: UIAsset | null;
    borderPadding?: number;
    dialogWidth?: number;
    dialogWidthPct?: number;
    dialogHeightPct?: number;
    dialogPadding?: number;
    confirmButtonImage?: UIAsset | null;
    cancelButtonImage?: UIAsset | null;
    confirmHoverImage?: UIAsset | null;
    cancelHoverImage?: UIAsset | null;
    confirmHoverColor?: string;
    cancelHoverColor?: string;
    buttonPadding?: number;
    buttonBorderRadius?: number;
    buttonSizeMode?: 'stretch' | 'contain' | 'cover' | 'tile' | 'nine-slice';
    buttonSlice?: number;
    frame?: VNBoxFrame;
    buttonFrame?: VNBoxFrame;
    buttonHoverTextColor?: string;
    independentLayout?: boolean;
    boxRect?: { x: number; y: number; width: number; height: number };
    confirmRect?: { x: number; y: number; width: number; height: number };
    cancelRect?: { x: number; y: number; width: number; height: number };
}

export interface VNConfirmDialogSettings extends VNConfirmVariantStyle {
    quitTitle?: string;
    quitMessage?: string;
    quitConfirmLabel?: string;
    quitCancelLabel?: string;
    newGameTitle?: string;
    newGameMessage?: string;
    newGameConfirmLabel?: string;
    newGameCancelLabel?: string;
    eraseSaveTitle?: string;
    eraseSaveMessage?: string;
    eraseSaveConfirmLabel?: string;
    eraseSaveCancelLabel?: string;
    variants?: { quit?: VNConfirmVariantStyle; newGame?: VNConfirmVariantStyle; eraseSave?: VNConfirmVariantStyle };
}

export type UIAsset = {
    type: 'image' | 'video';
    id: VNID;
    trimStart?: number;
    trimEnd?: number;
}

export interface VNCursorSlot {
    image?: UIAsset | null;
    size?: number;
    hotPreset?: 'tip' | 'center';
    hotX?: number;
    hotY?: number;
}

export enum UIElementType {
    PlayerControls = 'PlayerControls',
    Button = 'Button',
    Text = 'Text',
    Image = 'Image',
    SaveSlotGrid = 'SaveSlotGrid',
    SettingsSlider = 'SettingsSlider',
    SettingsToggle = 'SettingsToggle',
    CharacterPreview = 'CharacterPreview',
    TextInput = 'TextInput',
    Dropdown = 'Dropdown',
    Checkbox = 'Checkbox',
    AssetCycler = 'AssetCycler',
    CGGallery = 'CGGallery',
    ChapterSelect = 'ChapterSelect',
    MusicGallery = 'MusicGallery',
    Inventory = 'Inventory',
    HotSpot = 'HotSpot',
    draggableImageElement = 'draggableImageElement',
    Meter = 'Meter',
    Customizer = 'Customizer',
    Timer = 'Timer',
    Item = 'Item',
    Custom = 'Custom',
}

export interface UIAppearanceState {
    id: VNID;
    name?: string;
    conditions: VNCondition[];
    primaryColor?: string;
    image?: UIAsset | null;
    opacity?: number;
    scale?: number;
    rotation?: number;
    glowColor?: string;
    glowSize?: number;
    transitionMs?: number;
}

interface BaseUIElement extends importClickFeedbackPolicy {
    id: VNID;
    name: string;
    type: UIElementType;
    x: number; y: number; width: number; height: number;
    anchorX: number; anchorY: number;
    opacity?: number;
    startHidden?: boolean;
    layer?: number;
    parallaxDepth?: number;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    fitToContent?: boolean;
    conditions?: VNCondition[];
    conditionTransition?: 'fade';
    conditionTransitionDuration?: number;
    conditionEffects?: import('../../types/shared').VNLiveEffect[];
    disabledConditions?: VNCondition[];
    appearanceStates?: UIAppearanceState[];
    transitionIn?: 'none' | 'fade' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'scale';
    transitionDuration?: number;
    transitionDelay?: number;
    transitionFade?: boolean;
    transitionDistance?: number;
    transitionOnReveal?: boolean;
    interactive?: boolean;
    draggable?: boolean;
    snapBack?: boolean;
    snapToHotSpot?: boolean;
    hideOnDrop?: boolean;
    dragTag?: string;
    boundItemId?: VNID;
    actions?: VNUIAction[];
    clickSoundId?: VNID | null;
    hoverSoundId?: VNID | null;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: UIAsset | null;
    locked?: boolean;
    groupId?: string;
    styleRef?: VNStyleKind;
    styleOverrides?: string[];
}

export type VNStyleKind = 'button' | 'panel' | 'heading' | 'label' | 'slider' | 'toggle' | 'saveSlot';
export type VNUIStyles = Partial<Record<VNStyleKind, Record<string, unknown>>>;

export interface UIButtonElement extends BaseUIElement {
    type: UIElementType.Button;
    text: string;
    font: VNFontSettings;
    action: VNUIAction;
    actions?: VNUIAction[];
    image: UIAsset | null;
    hoverImage: UIAsset | null;
    clickSoundId: VNID | null;
    hoverSoundId: VNID | null;
    backgroundColor?: string;
    hoverBackgroundColor?: string;
    borderRadius?: number;
    paddingX?: number;
    contentBox?: VNContentBox;
    frame?: VNBoxFrame;
    hoverTextColor?: string;
    pressedBackgroundColor?: string;
}

export interface UITextShadow {
    enabled: boolean;
    offsetX: number;
    offsetY: number;
    blur: number;
    color: string;
}

export interface UITextGradient {
    enabled: boolean;
    type: 'linear' | 'radial';
    angle: number;
    colors: string[];
}

export interface UITextElement extends BaseUIElement {
    type: UIElementType.Text;
    text: string;
    font: VNFontSettings;
    textAlign: VNTextAlign;
    verticalAlign: VNVAlign;
    textShadow?: VNTextShadow;
    textGradient?: VNTextGradient;
    scroll?: VNTextScroll;
    firstLetter?: VNFirstLetter | null;
}
export interface VNFirstLetter {
    family: string;
    scale?: number;
    color?: string;
}
export interface UIImageElement extends BaseUIElement {
    scenePlacement?: boolean;
    type: UIElementType.Image;
    background?: { type: 'image' | 'video', assetId: VNID, loop?: boolean, trimStart?: number, trimEnd?: number, muted?: boolean } | { type: 'color', value: string };
    image: UIAsset | null;
    objectFit?: 'contain' | 'cover' | 'fill';
    contentBox?: VNContentBox;
    frame?: VNBoxFrame;
    conditionReplay?: 'restart' | 'pause' | 'once';
}
export interface UIChapterSelectElement extends BaseUIElement {
    type: UIElementType.ChapterSelect;
    columns?: number;
    gap?: number;
    showNames?: boolean;
    showDescriptions?: boolean;
    nameFont?: VNFontSettings;
    descriptionFont?: VNFontSettings;
    backgroundColor?: string;
    cardColor?: string;
    cardBorderRadius?: number;
    lockedColor?: string;
    lockedText?: string;
    lockedPlaceholderAssetId?: VNID | null;
    hideBackgroundPanel?: boolean;
    slotLayout?: 'grid' | 'free';
    slotRects?: UISlotRect[];
}

export interface UISlotRect {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface UISlotDesignPart {
    id: string;
    partType: 'screenshot' | 'image' | 'text';
    x: number;
    y: number;
    width: number;
    height: number;
    asset?: UIAsset | null;
    objectFit?: 'contain' | 'cover' | 'fill';
    text?: string;
    font?: VNFontSettings;
    borderRadius?: number;
    visibleWhen?: 'always' | 'occupied' | 'empty';
}
export interface UISlotDesign {
    enabled?: boolean;
    background?: { type: 'color'; value: string } | { type: 'image'; assetId: VNID | null };
    parts: UISlotDesignPart[];
}
export interface UISaveSlotGridElement extends BaseUIElement {
    slotMode?: 'auto' | 'save' | 'load';
    showAutosave?: boolean;
    autosaveLabel?: string;
    showQuickSave?: boolean;
    quickSaveLabel?: string;
    type: UIElementType.SaveSlotGrid;
    slotCount: number;
    slotsPerPage?: number;
    slotColumns?: number;
    font: VNFontSettings;
    emptySlotText: string;
    slotLayout?: 'grid' | 'free';
    slotRects?: UISlotRect[];
    slotBackgroundColor?: string;
    slotBorderColor?: string;
    slotHoverBorderColor?: string;
    slotHoverImage?: UIAsset | null;
    slotHoverImageFit?: 'cover' | 'contain' | 'stretch';
    slotHeaderColor?: string;
    slotTextColor?: string;
    emptySlotTextColor?: string;
    emptySlotFont?: VNFontSettings;
    pageIndicatorFont?: VNFontSettings;
    prevButtonText?: string;
    nextButtonText?: string;
    navButtonFont?: VNFontSettings;
    hideInfoBar?: boolean;
    hideSlotLabel?: boolean;
    slotLabelText?: string;
    storageWarningText?: string;
    eraseTooltip?: string;
    unknownSceneText?: string;
    hideEraseButtons?: boolean;
    slotDesign?: UISlotDesign;
    hideNavButtons?: boolean;
    hidePageIndicator?: boolean;
}
export type GameSetting = 'musicVolume' | 'sfxVolume' | 'voiceVolume' | 'ambientVolume' | 'textSpeed' | 'autoAdvanceDelay' | 'textboxOpacity' | 'textSize';
export interface UISettingsSliderElement extends BaseUIElement {
    type: UIElementType.SettingsSlider;
    setting: GameSetting;
    thumbColor?: string;
    trackColor?: string;
    thumbImage?: UIAsset | null;
    trackImage?: UIAsset | null;
    trackHeight?: number;
    thumbSize?: number;
    fillColor?: string;
    variableId?: VNID;
    minValue?: number;
    maxValue?: number;
    valueStep?: number;
    actions?: VNUIAction[];
}
export type GameToggleSetting = 'enableSkip' | 'skipReadOnly' | 'fullscreen' | 'clickFeedbackSound' | 'autoAdvance' | 'easyMiniGames' | 'skipMiniGames';

export interface UISettingsToggleElement extends BaseUIElement {
    type: UIElementType.SettingsToggle;
    size?: number;
    setting: GameToggleSetting;
    text: string;
    font: VNFontSettings;
    checkedImage?: UIAsset | null;
    uncheckedImage?: UIAsset | null;
    checkboxColor?: string;
    variableId?: VNID;
    checkedValue?: string | number | boolean;
    uncheckedValue?: string | number | boolean;
    actions?: VNUIAction[];
}
export interface UICharacterPreviewElement extends BaseUIElement {
    type: UIElementType.CharacterPreview;
    characterId: VNID;
    poseId?: VNID;
    characterSource?: 'fixed' | 'player';
    expressionId?: VNID | null;
    layerVariableMap: Record<VNID, VNID>;
    playAnimations?: boolean;
    playEffects?: boolean;
}

export interface UITextInputElement extends BaseUIElement {
    type: UIElementType.TextInput;
    placeholder: string;
    variableId: VNID;
    font: VNFontSettings;
    backgroundColor?: string;
    borderColor?: string;
    maxLength?: number;
}

export interface DropdownOption {
    id: VNID;
    label: string;
    value: string | number | boolean;
}

export interface UIDropdownElement extends BaseUIElement {
    type: UIElementType.Dropdown;
    variableId: VNID;
    options: DropdownOption[];
    font: VNFontSettings;
    arrowSide?: 'left' | 'right';
    backgroundColor?: string;
    borderColor?: string;
    hoverColor?: string;
    borderRadius?: number;
    actions?: VNUIAction[];
}

export interface UICheckboxElement extends BaseUIElement {
    type: UIElementType.Checkbox;
    label: string;
    variableId: VNID;
    checkedValue: string | number | boolean;
    uncheckedValue: string | number | boolean;
    font: VNFontSettings;
    checkboxColor?: string;
    labelColor?: string;
    size?: number;
    actions?: VNUIAction[];
}

export interface AssetCondition {
    assetId: VNID;
    conditions: {
        variableId: VNID;
        value: string;
    }[];
}

export interface UIAssetCyclerElement extends BaseUIElement {
    type: UIElementType.AssetCycler;
    characterId: VNID;
    layerId: VNID;
    variableId: VNID;
    assetIds: VNID[];
    label?: string;
    font: VNFontSettings;
    showAssetName?: boolean;
    arrowColor?: string;
    arrowSize?: number;
    backgroundColor?: string;
    visible?: boolean;
    assetConditions?: AssetCondition[];
    filterPattern?: string;
    filterVariableId?: VNID;
    filterVariableIds?: VNID[];
}

export interface UICGGalleryElement extends BaseUIElement {
    type: UIElementType.CGGallery;
    columns: number;
    gap: number;
    backgroundColor?: string;
    thumbnailBorderColor?: string;
    thumbnailBorderRadius?: number;
    showNames?: boolean;
    viewerCloseHint?: string;
    nameFont?: VNFontSettings;
    lockedColor?: string;
    lockedText?: string;
    categoryFilter?: string;
    slotLayout?: 'grid' | 'free';
    slotRects?: UISlotRect[];
    hideBackgroundPanel?: boolean;
}

export type MusicPlayerPartType =
    | 'songList'
    | 'artwork'
    | 'songTitle'
    | 'artistName'
    | 'playPause'
    | 'prevButton'
    | 'nextButton'
    | 'seekBar'
    | 'timeLabel'
    | 'loopToggle'
    | 'shuffleToggle';

export interface UIMusicPlayerPart {
    id: string;
    partType: MusicPlayerPartType;
    x: number;
    y: number;
    width: number;
    height: number;
    visible?: boolean;
    color?: string;
    backgroundColor?: string;
    borderRadius?: number;
    font?: VNFontSettings;
    image?: UIAsset | null;
    imageActive?: UIAsset | null;
    objectFit?: 'contain' | 'cover' | 'fill';
    rowGap?: number;
    rowColor?: string;
    playingRowColor?: string;
    showArtworkInList?: boolean;
    showArtistInList?: boolean;
    trackColor?: string;
    thumbColor?: string;
}

export interface UIMusicGalleryElement extends BaseUIElement {
    type: UIElementType.MusicGallery;
    parts: UIMusicPlayerPart[];
    backgroundColor?: string;
    backgroundImage?: UIAsset | null;
    borderRadius?: number;
    hideBackgroundPanel?: boolean;
    categoryFilter?: string;
    lockedText?: string;
    lockedColor?: string;
    hideLockedSongs?: boolean;
    noSongText?: string;
    onLeave?: 'stop' | 'keepPlaying';
}

export interface UIInventoryGridElement extends BaseUIElement {
    type: UIElementType.Inventory;
    columns: number;
    gap?: number;
    rows?: number;
    columnGap?: number;
    rowGap?: number;
    backgroundColor?: string;
    slotColor?: string;
    slotBorderColor?: string;
    slotBorderRadius?: number;
    showNames?: boolean;
    showQuantity?: boolean;
    showUseButton?: boolean;
    allowReorder?: boolean;
    useButtonText?: string;
    otherCategoryLabel?: string;
    useButtonImage?: { type: 'image' | 'video'; id: VNID } | null;
    useButtonHoverImage?: { type: 'image' | 'video'; id: VNID } | null;
    useButtonColor?: string;
    useButtonHoverColor?: string;
    useButtonTextColor?: string;
    useButtonFont?: VNFontSettings;
    useButtonRadius?: number;
    hideUnowned?: boolean;
    nameFont?: VNFontSettings;
    categoryFilter?: string;
    emptyText?: string;
    selectedBorderColor?: string;
    collectionId?: VNID;
    slotButton?: 'use' | 'buy' | 'sell' | 'discard' | 'none';
    discardMode?: 'destroy' | 'move';
    discardToCollectionId?: VNID;
    itemsPerPage?: number;
    prevPageText?: string;
    nextPageText?: string;
    hidePageButtons?: boolean;
    hidePageIndicator?: boolean;
    sellToCollectionId?: VNID;
    slotButtonActions?: VNUIAction[];
    slotLayout?: 'grid' | 'free';
    slotRects?: UISlotRect[];
    hideBackgroundPanel?: boolean;
    squareSlots?: boolean;
    hideSlotBox?: boolean;
    quantityFont?: VNFontSettings;
    quantityColor?: string;
    quantityBgColor?: string;
    quantityPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export interface UIHotSpotElement extends BaseUIElement {
    arrival?: import('../player-controls/types').ArrivalTrigger;
    type: UIElementType.HotSpot;
    shape: HotSpotShape;
    points?: number[];
    trigger: HotSpotTrigger;
    acceptedElementIds?: VNID[];
    acceptTag?: string;
    highlightColor?: string;
    visible?: boolean;
    visibleOpacity?: number;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: UIAsset | null;
}

export interface UIItemElement extends BaseUIElement {
    type: UIElementType.Item;
    itemId: VNID | null;
    mode?: 'display' | 'pickup';
    showName?: boolean;
    showCount?: boolean;
    onlyWhileOwned?: boolean;
    pickupQuantity?: number;
    pickupOnce?: boolean;
}

export interface UIdraggableImageElementElement extends BaseUIElement {
    type: UIElementType.draggableImageElement;
    image: UIAsset | null;
    hoverImage?: UIAsset | null;
    selectedImage?: UIAsset | null;
    draggableImageElementRegions?: draggableImageElementRegion[];
}

export interface UIMeterElement extends BaseUIElement {
    type: UIElementType.Meter;
    variableId?: VNID;
    minValue?: number;
    maxValue?: number;
    direction?: 'ltr' | 'rtl' | 'up';
    fillColor?: string;
    fillColorEnd?: string;
    fillImage?: UIAsset | null;
    backgroundColor?: string;
    backgroundImage?: UIAsset | null;
    borderColor?: string;
    borderRadius?: number;
    showLabel?: boolean;
    label?: string;
    labelFont?: VNFontSettings;
    showValue?: boolean;
    valueFormat?: 'value' | 'valueMax' | 'percent' | 'band';
    valueFont?: VNFontSettings;
    fillFromBand?: boolean;
    style?: 'bar' | 'battery' | 'segments' | 'icons';
    segmentCount?: number;
    segmentGap?: number;
    iconImage?: UIAsset | null;
    iconEmptyImage?: UIAsset | null;
    iconCount?: number;
    iconStep?: 'full' | 'half' | 'quarter';
    iconSize?: number;
    iconGap?: number;
    lowThresholdPct?: number;
    lowAnimations?: Array<'shake' | 'pulse' | 'flash' | 'wave'>;
    lowFlashColor?: string;
    changeAnimationUp?: 'none' | 'pop' | 'flash' | 'shake' | 'wave';
    changeAnimationDown?: 'none' | 'pop' | 'flash' | 'shake' | 'wave';
    changeFlashColorUp?: string;
    changeFlashColorDown?: string;
    alignX?: 'left' | 'center' | 'right';
    alignY?: 'top' | 'center' | 'bottom';
}

export interface UICustomizerCategory {
    layerId: VNID;
    label?: string;
    variableId: VNID;
    pickerStyle?: 'swatches' | 'arrows' | 'buttons' | 'dropdown';
}

export interface UICustomizerOptionMeta {
    conditionGroups?: VNCondition[][];
    conditions?: VNCondition[];
    whenUnmet?: 'hide' | 'lock';
    swatchImage?: UIAsset | null;
}
export interface UICustomizerElement extends BaseUIElement {
    type: UIElementType.Customizer;
    characterId: VNID;
    poseId?: VNID;
    expressionId?: VNID;
    categories: UICustomizerCategory[];
    layout?: 'preview-left' | 'preview-right' | 'preview-top' | 'free';
    previewPercent?: number;
    previewRect?: UISlotRect;
    pickersRect?: UISlotRect;
    previewBackgroundColor?: string;
    previewBackgroundImage?: UIAsset | null;
    previewBorderColor?: string;
    previewBorderRadius?: number;
    hidePickersPanel?: boolean;
    showLabels?: boolean;
    font?: VNFontSettings;
    backgroundColor?: string;
    borderColor?: string;
    borderRadius?: number;
    swatchSize?: number;
    swatchGap?: number;
    selectedColor?: string;
    backgroundImage?: UIAsset | null;
    arrowImage?: UIAsset | null;
    arrowColor?: string;
    arrowSize?: number;
    buttonColor?: string;
    buttonTextColor?: string;
    optionMeta?: Record<VNID, UICustomizerOptionMeta>;
    showRandomize?: boolean;
    showReset?: boolean;
    randomizeLabel?: string;
    resetLabel?: string;
}

export interface UICustomElement extends BaseUIElement {
    type: UIElementType.Custom;
    pluginType: string;
    props: Record<string, any>;
}

export interface UITimerElement extends BaseUIElement {
    type: UIElementType.Timer;
    durationSeconds: number;
    showCountdown?: boolean;
    loop?: boolean;
    actions?: VNUIAction[];
}

export interface UIPlayerControlsElement extends BaseUIElement {
    type: UIElementType.PlayerControls;
    controlStyle?: 'pad' | 'action'; controlId?: string; label?: string;
    controlOwner?: {kind:'global'} | {kind:'scene';sceneId:string} | {kind:'screen';screenId:string};
}

export type VNUIElement =
    | UIPlayerControlsElement
    | UIButtonElement | UITextElement | UIImageElement | UISaveSlotGridElement
    | UISettingsSliderElement | UISettingsToggleElement | UICharacterPreviewElement | UITextInputElement | UIDropdownElement | UICheckboxElement | UIAssetCyclerElement | UICGGalleryElement | UIChapterSelectElement | UIMusicGalleryElement | UIInventoryGridElement
    | UIHotSpotElement | UIdraggableImageElementElement | UIMeterElement | UICustomizerElement | UITimerElement | UIItemElement | UICustomElement;

export interface VNScreenBackgroundLayer {
    id: VNID;
    background: { type: 'color', value: string, opacity?: number } | { type: 'image' | 'video', assetId: VNID | null, loop?: boolean, trimStart?: number, trimEnd?: number, opacity?: number };
    layer?: number;
    parallaxDepth?: number;
    transition?: VNScreenBgTransition;
    transitionDuration?: number;
}

export type VNScreenBgTransition = 'none' | 'fade' | 'crossfade' | 'dissolve' | 'slide' | 'iris' | 'wipe';

export type VNScreenCategory = 'menu' | 'hud' | 'overlay' | 'system' | 'screen';

export interface VNUIScreen {
    playerControls?: import('../player-controls/types').PlayerControls;
    saveLoadPolicy?: 'restore' | 'restart';
    id: VNID;
    name:string;
    category?: VNScreenCategory;
    background: { type: 'color', value: string, opacity?: number } | { type: 'image' | 'video', assetId: VNID | null, loop?: boolean, trimStart?: number, trimEnd?: number, opacity?: number };
    music: { audioId: VNID | null, policy: 'continue' | 'stop', volume?: number, audioAdjust?: import('../scene/types').VNAudioAdjust };
    ambientNoise: { audioId: VNID | null, policy: 'continue' | 'stop', volume?: number, audioAdjust?: import('../scene/types').VNAudioAdjust };
    allowGalleryMusic?: boolean;
    elements: Record<VNID, VNUIElement>;
    effects?: VNScreenOverlayEffect[];
    inactiveEffects?: VNScreenOverlayEffect[];
    transitionIn?: 'none' | 'fade' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'crossfade' | `custom:${string}`;
    transitionOut?: 'none' | 'fade' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'crossfade' | `custom:${string}`;
    transitionInColor?: string;
    transitionOutColor?: string;
    transitionDuration?: number;
    transitionInDuration?: number;
    transitionOutDuration?: number;
    showDialogue?: boolean;
    passThrough?: boolean;
    winCondition?: VNHotZoneWinCondition;
    parallax?: VNParallaxSettings;
    lookAround?: import('../../types/shared').VNLookAroundSettings;
    backgroundParallaxDepth?: number;
    backgroundLayer?: number;
    backgroundTransition?: VNScreenBgTransition;
    backgroundTransitionDuration?: number;
    additionalBackgrounds?: VNScreenBackgroundLayer[];
    hudAboveDialogue?: boolean;
    pauseSceneWhileOpen?: boolean;
    hudNonBlocking?: boolean;
    showScreensBeneath?: boolean;
    resetElementVisibilityOnOpen?: boolean;
    backdropOpacity?: number;
    backdropBlur?: number;
    onCloseBehavior?: 'default' | 'resume' | 'advance' | 'runActions';
    onCloseActions?: VNUIAction[];
    openHotkey?: string;
    _legacyHotZone?: {
        hotSpots?: Record<VNID, VNHotSpot>;
        hotZoneElements?: Record<VNID, VNHotZoneElement>;
        screenType?: 'standard' | 'hotzone';
    };
}


export type HotSpotShape = 'rect' | 'circle' | 'poly';

export type HotSpotTrigger = 'click' | 'hover' | 'drag-drop' | 'arrival';

export interface VNHotSpot extends importClickFeedbackPolicy {
    arrival?: import('../player-controls/types').ArrivalTrigger;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    id: VNID;
    name: string;
    shape: HotSpotShape;
    points?: number[];
    x: number;
    y: number;
    width: number;
    height: number;
    trigger: HotSpotTrigger;
    acceptedElementIds?: VNID[];
    acceptTag?: string;
    actions: VNUIAction[];
    conditions?: VNCondition[];
    highlightColor?: string;
    visible?: boolean;
    visibleOpacity?: number;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: UIAsset | null;
}

export type HotZoneElementType = 'image' | 'text' | 'button' | 'video' | 'textInput' | 'draggableImageElement';

export interface VNHotZoneElement extends importClickFeedbackPolicy {
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    id: VNID;
    name: string;
    elementType?: HotZoneElementType;
    imageId: VNID;
    videoId?: VNID;
    objectFit?: 'contain' | 'cover' | 'fill';
    videoLoop?: boolean;
    videoMuted?: boolean;
    videoTrimStart?: number;
    videoTrimEnd?: number;
    text?: string;
    font?: VNFontSettings;
    placeholder?: string;
    variableId?: VNID;
    backgroundColor?: string;
    borderColor?: string;
    maxLength?: number;
    x: number;
    y: number;
    width: number;
    height: number;
    draggable?: boolean;
    snapBack?: boolean;
    snapToHotSpot?: boolean;
    hideOnDrop?: boolean;
    dragTag?: string;
    boundItemId?: VNID;
    conditions?: VNCondition[];
    actions?: VNUIAction[];
    clickSoundId?: VNID | null;
    hoverSoundId?: VNID | null;
    hoverCursor?: 'auto' | 'hand' | 'arrow' | 'custom';
    hoverCursorImage?: UIAsset | null;
    hoverImageId?: VNID;
    selectedImageId?: VNID;
    draggableImageElementRegions?: draggableImageElementRegion[];
}

export interface VNHotZoneWinCondition {
    repeat?: 'legacy' | 'opening' | 'edge' | 'game';
    type: 'allPlaced' | 'variable';
    variableId?: VNID;
    operator?: VNConditionOperator;
    value?: string | number | boolean;
    actions: VNUIAction[];
}
