import { shadowOf, SHAPED_LIGHT_DEFAULTS } from '../features/lighting/characterLighting';
import { CharacterGroundShadow } from '../features/lighting/CharacterGroundShadow';
import LookAroundRoom from './ui/LookAroundRoom';
import { isEditorShortcutBlocked, releaseFieldFocus } from '../utils/editorShortcuts';
import {resolveVarNumber} from './live-preview/systems/resolveVarNumber';
import {ScreenOverlayEffects} from './live-preview/ScreenOverlayEffects';
import {upsertOverlayEffect} from '../types';
import { authoredNumber } from '../utils/renderingRules';
import { resolveVideoTrim } from '../utils/videoTrim';
import { chromeEdgeOverride, isPictureEdge } from '../utils/boxFrame';
import { EventExecution, eventVariableDefinitions } from '../utils/eventExecution';
import { resolveVariableWrite } from '../utils/variableWrite';
import { evaluateTypedConditions, normalizeRuntimeValues } from '../utils/runtimeRules';
import { useCanvasZoom } from '../hooks/useCanvasZoom';
import CanvasZoomControls from './ui/CanvasZoomControls';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { VNID, VNPosition, VNTransition, VNPositionPreset, VNContentBox } from '../types';
import type { VNScreenOverlayEffect } from '../types';
import { VNProject } from '../types/project';
import {
    CommandType, ShowCharacterCommand, DialogueCommand, FlashScreenCommand, ChoiceOption,
    ChoiceCommand, SetBackgroundCommand, ShowTextCommand, ShowImageCommand, VNScene, ShowButtonCommand,
    PlayMovieCommand, VNCommand, TextInputCommand, ShowItemCommand, PlaceLightsCommand, VNLight
} from '../features/scene/types';
import { useProject } from '../contexts/ProjectContext';
import ResizableDraggable from './menu-editor/ResizableDraggable';
import CanvasSnapGuides from './menu-editor/CanvasSnapGuides';
import { snapRect, insetRect, SnapGuide, SnapRect } from '../utils/canvasSnap';
import { computeCharacterFitPlacement } from '../utils/characterFit';
import { computeGrade, gradeToBackgroundStyle, gradeToCharacterFilter, gradeToSpriteTint } from './live-preview/systems/dayNightGrade';
import ContentBoxEditor from './menu-editor/ContentBoxEditor';
import { computeAlphaBounds } from '../utils/alphaBounds';
import { resolveCommandCharacterId, resolvePlayerCharacterName } from '../utils/playerCharacter';

const LightMarker: React.FC<{ light: VNLight; index: number; aspect: number; onMove: (x: number, y: number) => void; onPatch: (patch: Partial<VNLight>) => void }> = ({ light, index, aspect, onMove, onPatch }) => {
    const { t } = useTranslation('staging');
    const drag = (e: React.PointerEvent, report: (x: number, y: number) => void) => {
        e.stopPropagation(); e.preventDefault();
        const parent = (e.currentTarget as HTMLElement).parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const move = (ev: PointerEvent) => report(((ev.clientX - rect.left) / rect.width) * 100, ((ev.clientY - rect.top) / rect.height) * 100);
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    };
    const onPointerDown = (e: React.PointerEvent) => drag(e, (x, y) => onMove(Math.round(Math.max(0, Math.min(100, x)) * 10) / 10, Math.round(Math.max(0, Math.min(100, y)) * 10) / 10));
    const color = light.type === 'candle' ? '#ffb13b' : (light.color || (light.type === 'star' ? '#ffffff' : light.type === 'sunbeam' ? SHAPED_LIGHT_DEFAULTS.sunbeam.color
        : light.type === 'shimmer' ? SHAPED_LIGHT_DEFAULTS.shimmer.color : light.type === 'fireworks' ? '#ffd23b' : '#ff3b3b'));
    const beam = light.type === 'sunbeam' ? (() => {
        const d = SHAPED_LIGHT_DEFAULTS.sunbeam, angle = light.angle ?? d.angle, length = light.length ?? d.length, rad = angle * Math.PI / 180;
        return { angle, length, tipX: light.x + Math.sin(rad) * length * aspect, tipY: light.y + Math.cos(rad) * length };
    })() : null;
    const aimBeam = (e: React.PointerEvent) => drag(e, (px, py) => {
        const dx = (px - light.x) / aspect, dy = py - light.y;
        const angle = Math.max(-80, Math.min(80, Math.atan2(dx, dy) * 180 / Math.PI)), length = Math.max(10, Math.min(150, Math.hypot(dx, dy)));
        onPatch({ angle: Math.round(angle), length: Math.round(length) });
    });
    const dashed = { position: 'absolute' as const, border: `2px dashed ${color}`, opacity: 0.75, pointerEvents: 'none' as const, transform: 'translate(-50%, -50%)' };
    return <>
        {beam && <>
            <div style={{ position: 'absolute', left: `${light.x}%`, top: `${light.y}%`, width: 2, height: `${beam.length}%`, background: color, opacity: 0.7, transformOrigin: '50% 0', transform: `translateX(-50%) rotate(${-beam.angle}deg)`, pointerEvents: 'none', zIndex: 41 }} />
            <div onPointerDown={aimBeam} data-testid="beam-end" title={t('beamEndTitle', 'Drag to aim the sunbeam and set its length')}
                style={{ position: 'absolute', left: `${beam.tipX}%`, top: `${beam.tipY}%`, width: 14, height: 14, transform: 'translate(-50%, -50%)', borderRadius: 3, background: 'rgba(0,0,0,0.5)', border: `2px solid ${color}`, cursor: 'crosshair', pointerEvents: 'auto', zIndex: 42 }} />
        </>}
        {light.type === 'shimmer' && <div style={{ ...dashed, left: `${light.x}%`, top: `${light.y}%`, width: `${light.width ?? SHAPED_LIGHT_DEFAULTS.shimmer.width}%`, height: `${light.height ?? SHAPED_LIGHT_DEFAULTS.shimmer.height}%`, borderRadius: '50%', zIndex: 40 }} />}
        {light.type === 'fireworks' && <div style={{ ...dashed, left: `${light.x}%`, top: `${light.y}%`, width: `${light.spread ?? SHAPED_LIGHT_DEFAULTS.fireworks.spread}%`, height: `${(light.spread ?? SHAPED_LIGHT_DEFAULTS.fireworks.spread) * 0.4 / aspect}%`, borderRadius: '50%', zIndex: 40 }} />}
        <div
            onPointerDown={onPointerDown}
            title={t('lightMarkerTitle', { type: t('light' + light.type.charAt(0).toUpperCase() + light.type.slice(1)), n: index + 1 })}
            style={{ position: 'absolute', left: `${light.x}%`, top: `${light.y}%`, transform: 'translate(-50%, -50%)', cursor: 'grab', pointerEvents: 'auto', zIndex: 41 }}
        >
            <div style={{ width: 18, height: 18, borderRadius: '50%', background: color, boxShadow: `0 0 10px 3px ${color}`, border: '2px solid rgba(255,255,255,0.95)' }} />
        </div>
    </>;
};

const ResizeHandle: React.FC<{ onMouseDown: (e: React.MouseEvent) => void; title?: string; corner?: 'br' | 'tr' | 'bl' | 'tl'; box?: VNContentBox; mirrored?: boolean }> = ({ onMouseDown, title, corner = 'br', box, mirrored }) => {
    const cursor = ((corner === 'br' || corner === 'tl') !== !!mirrored) ? 'nwse-resize' : 'nesw-resize';
    const hasBox = !!box && ((box.left || 0) > 0.005 || (box.top || 0) > 0.005 || (box.right || 0) > 0.005 || (box.bottom || 0) > 0.005);
    let pos: React.CSSProperties;
    if (hasBox && box) {
        const x = corner.includes('l') ? box.left : 1 - box.right;
        const y = corner.includes('t') ? box.top : 1 - box.bottom;
        pos = { left: `${x * 100}%`, top: `${y * 100}%`, transform: 'translate(-50%, -50%)' };
    } else {
        pos = corner === 'br' ? { right: -6, bottom: -6 } : corner === 'tr' ? { right: -6, top: -6 } : corner === 'bl' ? { left: -6, bottom: -6 } : { left: -6, top: -6 };
    }
    return <div data-vn-resize={corner} onMouseDown={onMouseDown} title={title} style={{ position: 'absolute', width: 12, height: 12, borderRadius: 3, background: '#0ea5e9', border: '2px solid #fff', boxShadow: '0 0 3px rgba(0,0,0,0.6)', cursor, zIndex: 60, ...pos }} />;
};

const ResizeHandles: React.FC<{ onStart: (e: React.MouseEvent, corner: ResizeCorner) => void; title?: string; box?: VNContentBox; mirrored?: boolean }> = ({ onStart, title, box, mirrored }) => (
    <>{RESIZE_CORNERS.map(c => <ResizeHandle key={c} corner={c} box={box} mirrored={mirrored} title={title} onMouseDown={e => onStart(e, c)} />)}</>
);

const SelectionFrame: React.FC<{ box?: VNContentBox; radius?: number | string }> = ({ box, radius = 3 }) => {
    const b = box || { left: 0, top: 0, right: 0, bottom: 0 };
    return <div aria-hidden data-vn-selection-frame="" style={{
        position: 'absolute', left: `calc(${b.left * 100}% - 3px)`, top: `calc(${b.top * 100}% - 3px)`,
        right: `calc(${b.right * 100}% - 3px)`, bottom: `calc(${b.bottom * 100}% - 3px)`,
        border: '1.5px solid #0ea5e9', borderRadius: radius, boxShadow: '0 0 0 1px rgba(0,0,0,0.35)',
        pointerEvents: 'none', zIndex: 59,
    }} />;
};

const RotateHandle: React.FC<{ onStart: (e: React.MouseEvent) => void; title?: string; box?: VNContentBox; place?: 'below' | 'above' | 'inside'; pivotY?: number }> = ({ onStart, title, box, place = 'below', pivotY = 0.5 }) => {
    const b = box || { left: 0, top: 0, right: 0, bottom: 0 };
    const cx = `${((b.left + (1 - b.right)) / 2) * 100}%`;
    const edge = place === 'below' ? `${(1 - b.bottom) * 100}%` : `${b.top * 100}%`;
    const STEM = 14;
    const gripTop = place === 'below' ? `calc(${edge} + ${STEM}px)` : place === 'above' ? `calc(${edge} - ${STEM}px)` : `calc(${edge} + 16px)`;
    const gripShift = place === 'above' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)';
    return (
        <>
            <span data-vn-rotate-pivot="" aria-hidden style={{ position: 'absolute', left: '50%', top: `${pivotY * 100}%`, width: 0, height: 0, pointerEvents: 'none' }} />
            {place !== 'inside' && <div aria-hidden style={{ position: 'absolute', left: cx, top: edge, width: 2, height: STEM, background: '#0ea5e9', transform: place === 'above' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)', pointerEvents: 'none', zIndex: 59 }} />}
            <div data-vn-rotate="" title={title} onMouseDown={onStart} style={{
                position: 'absolute', left: cx, top: gripTop, transform: gripShift, width: 18, height: 18, borderRadius: '50%',
                background: '#fff', border: '2px solid #0ea5e9', boxShadow: '0 0 3px rgba(0,0,0,0.6)', cursor: 'grab', zIndex: 60,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
                <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden style={{ pointerEvents: 'none' }}>
                    <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" fill="none" stroke="#0ea5e9" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M12.6 1.2v3.6H9" fill="none" stroke="#0ea5e9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </div>
        </>
    );
};

const ResizeReadout: React.FC<{ kind: string; size: { width: number; height: number; x?: number; y?: number }; x: number; y: number; ax: number; ay: number }> = ({ kind, size, x, y, ax, ay }) => {
    const left = x + (0.5 - ax) * size.width;
    const top = y - ay * size.height;
    const below = top < 6;
    return (
        <div data-vn-resize-readout="" className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
            style={{ left: `${left}%`, top: `${below ? y + (1 - ay) * size.height : top}%`, transform: below ? 'translate(-50%, 8px)' : 'translate(-50%, calc(-100% - 8px))', zIndex: 100001 }}>
            {resizeReadout(kind, size.width, size.height)}
        </div>
    );
};
import { VNCondition } from '../types/shared';
import { combineConditions, resolveConditionValue } from '../utils/conditionLogic';
import { stripDialogueTextCodes, processDialogueText } from './live-preview/dialogueTextCodes';
import { AnimatedDialogueText, useRainbowTick } from './live-preview/AnimatedDialogueText';
import { resolvedTextEffectFields, textEffectStackIssue } from '../features/dialogue-effects/model';
import { useTextMotionPreference } from '../features/dialogue-effects/preferences';
import { mentionGroupsOf, compileNameMentions, mentionEffectOf, subtractOverlaps } from '../utils/nameMentions';
import { compileGlossary } from '../utils/glossaryMatcher';
import { walkStagingCommands, CeMeta } from './staging/flattenStagingCommands';
import { cornerResize, resizeReadout, RESIZE_CORNERS, type CornerResizeStart, type ResizeCorner } from './staging/cornerResize';
import { normalizeSetVariableOperatorByType, calculateVariableValue, resolveSetVariableValue } from '../utils/variableUtils';
import { diceOf } from '../utils/dice';
import { VNFontSettings } from '../features/ui/types';
import { VNCharacterLayer } from '../features/character/types';
import { assetArtForPose, characterBaseArtForPose, resolvePoseId } from '../features/character/poseArt';
import { layerBoxStyle, layerOrderForPose, poseHiddenLayerIds, resolveLayerBox, normalizeLayerBox } from '../features/character/layout';
import { clipGroupsForStack, hasClipping, type ClipGroup } from '../features/character/clipping';
import ClipMask from './ui/ClipMask';
import DialogueBubbleTail from './ui/DialogueBubbleTail';
import { advanceKept, bubbleTail, keptStackIndexes, placeDialogueBox, placementKey, resolveBoxShape, shapeRadius, speakerLook, speakerStageX } from '../features/ui/dialogueBubble';
import type { VNLayerBox } from '../features/character/types';

const buildStagingComposite = (
    cData: any,
    sel: Record<string, string | null>,
    poseId?: string,
): { imageUrls: string[]; imageBoxes?: Array<VNLayerBox | null>; imageLayerIds: Array<string | null> } => {
    const imageUrls: string[] = [];
    const imageBoxes: Array<VNLayerBox | null> = [];
    const imageLayerIds: Array<string | null> = [];
    const base = characterBaseArtForPose(cData, poseId);
    if (base.imageUrl) { imageUrls.push(base.imageUrl); imageBoxes.push(null); imageLayerIds.push(null); }
    const hidden = poseHiddenLayerIds(cData, poseId);
    layerOrderForPose(cData, poseId).forEach((layer: VNCharacterLayer) => {
        if (hidden.has(layer.id)) return;
        const aId = sel[layer.id];
        const asset = aId ? layer.assets[aId] : null;
        const art = asset ? assetArtForPose(asset, poseId) : null;
        if (art?.imageUrl) {
            imageUrls.push(art.imageUrl);
            imageBoxes.push(asset ? (normalizeLayerBox(resolveLayerBox(layer, asset, poseId)) ?? null) : null);
            imageLayerIds.push(layer.id);
        }
    });
    return { imageUrls, ...(imageBoxes.some(Boolean) ? { imageBoxes } : {}), imageLayerIds };
};
import { resolveBoolLabels } from '../features/variables/booleanLabels';
import { compareBand, isBandOperator, formatBandedValue, resolveBand } from '../features/variables/bands';
import { EyeIcon, EyeSlashIcon, FilmIcon, VariablesIcon } from './icons';
import { computeArrangedPositions } from '../utils/characterArrange';
import Panel from './ui/Panel';
import CanvasEdgeFrame from './ui/CanvasEdgeFrame';
import TrimmedVideo from './ui/TrimmedVideo';
import { canvasPointPick, useCanvasPointPick } from '../utils/canvasPointPick';
import { useCommandRadial } from './inspector/CommandRadialContext';
import { fontSettingsToStyle, extractTextGradientStyle, buildTextEffectStyles, buildOrientationTransform, cssFontFamily } from '../utils/styleUtils';
import ChoiceButtonsView, { SingleChoiceButton } from './choice/ChoiceButtonsView';
import { gradeIsIdentity } from './live-preview/effects/colorGrade';
import ColorGradeFilterDef from './live-preview/effects/ColorGradeFilterDef';

import { DEFAULT_BACKGROUND_LAYER, sceneOverlayZ, sceneCharacterZ } from '../features/screen/stacking';
const STAGING_BACKGROUND_LAYER = DEFAULT_BACKGROUND_LAYER;
import { PolygonShapeSVG, PolygonVertexEditor, PolygonTraceOverlay } from './interactive-elements/HotSpotDrawTools';
import { subscribeTrace, TraceTarget } from './interactive-elements/hotspotTraceBus';
import { GradientText } from './ui/GradientText';
import { resolveInputChrome } from './chrome/uiChromeStyle';
import { resolveQuickMenuPill, quickMenuLabel } from './quickmenu/quickMenuChrome';

function hexToRgba(hex: string, opacity: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity / 100})`;
}

function buildImageBackgroundStyle(url: string, sizeMode: string, slicePx?: number): React.CSSProperties {
    switch (sizeMode) {
        case 'nine-slice': {
            const s = slicePx ?? 30;
            return {
                borderImageSource: `url(${url})`,
                borderImageSlice: `${s} fill`,
                borderImageWidth: `calc(var(--font-scale,1) * ${s}px)`,
                borderImageRepeat: 'stretch',
                borderStyle: 'solid',
                borderColor: 'transparent',
                borderWidth: `calc(var(--font-scale,1) * ${s}px)`,
            };
        }
        case 'contain':
            return { backgroundImage: `url(${url})`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
        case 'cover':
            return { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
        case 'tile':
            return { backgroundImage: `url(${url})`, backgroundSize: 'auto', backgroundRepeat: 'repeat' };
        case 'stretch':
        default:
            return { backgroundImage: `url(${url})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
    }
}
import { interpolateVariables, resolveCharacterDisplayName } from '../utils/variableInterpolation';
import { prepareResolvedCharacterLook } from '../features/character-actions/prepareLook';
import { expressionToShow } from '../features/character/playerExpression';

interface TextOverlay {
    id: VNID;
    layer?: number;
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
    textShadow?: { enabled: boolean; offsetX: number; offsetY: number; blur: number; color: string };
    textGradient?: { enabled: boolean; type: 'linear' | 'radial'; angle: number; colors: string[] };
    textBorder?: { enabled: boolean; width: number; color: string };
    textAlign?: 'left' | 'center' | 'right';
    verticalAlign?: 'top' | 'middle' | 'bottom';
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    scroll?: import('../types/shared').VNTextScroll;
}

interface ImageOverlay {
    id: VNID;
    layer?: number;
    imageUrl: string;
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
    fitToContent?: boolean;
    contentBox?: VNContentBox;
}

interface ButtonOverlay {
    id: VNID;
    layer?: number;
    text: string;
    x: number;
    y: number;
    anchorX: number;
    anchorY: number;
    width: number;
    height: number;
    backgroundColor: string;
    textColor: string;
    fontSize: number;
    fontWeight: string;
    textAlign: 'left' | 'center' | 'right';
    paddingX: number;
    borderRadius: number;
    opacity?: number;
    imageUrl?: string;
    hoverImageUrl?: string;
    imageSizing?: 'box';
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
    contentBox?: VNContentBox;
}

interface StageCharacterState {
    charId: VNID;
    layer?: number;
    position: VNPosition;
    imageUrls: string[];
    transition?: VNTransition;
    sourceCommandId?: string;
    scale?: number;
    inverted?: boolean;
    rotation?: number;
    flipY?: boolean;
    contentBox?: VNContentBox;
    layerSelections?: Record<VNID, VNID | null>;
}

interface StageState {
    backgroundUrl: string | null;
    backgroundIsVideo?: boolean;
    backgroundLoop?: boolean;
    backgroundTrimStart?: number;
    backgroundTrimEnd?: number;
    backgroundStack?: { commandId: string; url: string | null; color?: string; parallaxDepth?: number; layer?: number; isVideo?: boolean; loop?: boolean; trimStart?: number; trimEnd?: number }[];
    characters: Record<VNID, StageCharacterState>;
    textOverlays: TextOverlay[];
    imageOverlays: ImageOverlay[];
    buttonOverlays: ButtonOverlay[];
    hotSpotOverlays: { id: string; name: string; x: number; y: number; width: number; height: number; shape: 'rect' | 'circle' | 'poly'; points?: number[]; trigger: string; visible?: boolean; highlightColor?: string; rotation?: number; flipX?: boolean; flipY?: boolean }[];
    screen: {
        shake: { active: boolean; intensity: number };
        tint: string;
        tintOpacity?: number;
        tintOpacityVariableId?: string;
        zoom: number;
        panX: number;
        panY: number;
        overlayEffects: VNScreenOverlayEffect[];
    };
    dialogue: {
        characterName: string;
        characterColor: string;
        characterId: string | null;
        text: string;
        textEffect?: import('../features/scene/types').VNDialogueTextEffect;
        textEffects?: import('../features/dialogue-effects/model').TextEffectStack;
        nameTextEffects?: import('../features/dialogue-effects/model').TextEffectStack;
        nameEffectSpans?: ReturnType<typeof processDialogueText>['effectSpans'];
        textEffectGroups?: import('../features/dialogue-effects/groups').TextEffectGroups;
        textEffectKey?: string;
        thought?: boolean;
        textboxThemeId?: string | null;
    } | null;
    keptDialogue?: Array<NonNullable<StageState['dialogue']>>;
    movies?: NonNullable<StageState['movie']>[];
    movie: {
        videoUrl: string;
        videoName: string;
        loop?: boolean;
        layer?: number;
        displayMode: 'fullscreen' | 'overlay';
        x: number;
        y: number;
        width: number;
        height: number;
        opacity: number;
        objectFit: string;
        sourceCommandId?: string;
        trimStart?: number;
        trimEnd?: number;
    } | null;
    flash: { color: string } | null;
    choices: ChoiceOption[] | null;
    choiceLayout?: 'vertical' | 'horizontal' | 'free';
    choiceCommandId?: string | null;
    textInput: { prompt: string; placeholder?: string } | null;
    commandIndicator: { type: string; details: string } | null;
    variables: Record<string, string | number | boolean>;
}

const CeBadge: React.FC<{ name: string }> = ({ name }) => (
    <span
        className="absolute -top-2.5 -left-2.5 z-[70] pointer-events-none px-1 py-[1px] rounded bg-violet-600/90 text-white text-[9px] leading-tight shadow whitespace-nowrap max-w-[160px] truncate"
        aria-hidden
    >
        🧩 {name}
    </span>
);

const CE_OUTLINE_STYLE: React.CSSProperties = { outline: '1px dashed rgba(167,139,250,0.85)', outlineOffset: 2 };

const StagingArea: React.FC<{
    project: VNProject;
    activeSceneId: VNID;
    selectedCommandIndex: number | null;
    className?: string;
    style?: React.CSSProperties;
    bare?: boolean;
    onSelectCommand?: (index: number | null) => void;
    onOpenCommonEvent?: (eventId: VNID, commandIndex: number) => void;
    headerAction?: React.ReactNode;
}> = ({ project, activeSceneId, selectedCommandIndex, className, style, bare, onSelectCommand, onOpenCommonEvent, headerAction }) => {
    const { dispatch } = useProject();
    const { t } = useTranslation('staging');
    const canvasTextPreference = useTextMotionPreference();
    const commandRadial = useCommandRadial();
    const [explanationDismissed,setExplanationDismissed]=useState(()=>{try{return localStorage.getItem('flourish:stagingExplanationDismissed')==='1';}catch{return false;}});
    const explanationId=React.useId();
    const explanationButton=useRef<HTMLButtonElement>(null);
    const setExplanationHidden=(hidden:boolean)=>{setExplanationDismissed(hidden);try{localStorage.setItem('flourish:stagingExplanationDismissed',hidden?'1':'0');}catch{}};
    const [showCommandIndicators, setShowCommandIndicators] = React.useState(true);
    const [showVariableState, setShowVariableState] = React.useState(false);
    const activePick = useCanvasPointPick();
    React.useEffect(() => {
        if (!activePick) return;
        const onKey = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return; if (e.key === 'Escape') canvasPointPick.cancel(); };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [activePick]);
    const [videoReloadNonce, setVideoReloadNonce] = React.useState(0);
    React.useEffect(() => {
        const onPlayEnded = () => setVideoReloadNonce(n => n + 1);
        window.addEventListener('flourish:playended', onPlayEnded);
        return () => window.removeEventListener('flourish:playended', onPlayEnded);
    }, []);
    const stageRef = React.useRef<HTMLDivElement>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);
    const [viewportSize, setStageSize] = React.useState({ width: 1280, height: 720 });
    const roomRef = React.useRef<HTMLDivElement>(null);
    const [roomSize,setRoomSize] = React.useState(viewportSize);
    const roomSettings = project.scenes[activeSceneId]?.lookAround;
    const stageSize = roomSettings?.enabled ? roomSize : viewportSize;
    const zoomCtl = useCanvasZoom(containerRef);
    const stageZoom = zoomCtl.zoom;
    const [stageState, setStageState] = React.useState<StageState>({
        backgroundUrl: null,
        characters: {},
        textOverlays: [],
        imageOverlays: [],
        buttonOverlays: [],
        hotSpotOverlays: [],
        screen: {
            shake: { active: false, intensity: 0 },
            tint: 'transparent',
            zoom: 1,
            panX: 0,
            panY: 0,
            overlayEffects: [],
        },
        dialogue: null,
        movie: null,
        flash: null,
        choices: null,
        textInput: null,
        commandIndicator: null,
        variables: {},
    });

    const [ceMeta, setCeMeta] = React.useState<Record<string, CeMeta>>({});

    React.useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        
        const measure = () => {
            const pw = el.clientWidth - 16;
            const ph = el.clientHeight - 16;
            const arW = project.gameResolution?.width || 1920;
            const arH = project.gameResolution?.height || 1080;
            const ar = arW / arH;
            let w = pw;
            let h = w / ar;
            if (h > ph) {
                h = ph;
                w = h * ar;
            }
            if (w > 0 && h > 0) {
                setStageSize({ width: Math.round(w * stageZoom), height: Math.round(h * stageZoom) });
            }
        };
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        measure();
        return () => observer.disconnect();
    }, [project.gameResolution, stageZoom]);

    React.useEffect(() => {
        const scene = project.scenes[activeSceneId];
        if (!scene) {
            setStageState({
                backgroundUrl: null, characters: {}, textOverlays: [], imageOverlays: [], buttonOverlays: [], hotSpotOverlays: [],
                screen: { shake: { active: false, intensity: 0 }, tint: 'transparent', zoom: 1, panX: 0, panY: 0, overlayEffects: [] },
                dialogue: null, movie: null, flash: null, choices: null, textInput: null, commandIndicator: null, variables: {},
            });
            setCeMeta({});
            return;
        }

        const evaluateConditions = (conditions: VNCondition[] | undefined, currentVariables: StageState['variables']): boolean => {
            return evaluateTypedConditions(conditions, currentVariables, eventVariableDefinitions(project));
        };

        let backgroundUrl: string | null = null;
        let backgroundIsVideo = false;
        let backgroundLoop = false;
        let backgroundTrimStart: number | undefined;
        let backgroundTrimEnd: number | undefined;
        let backgroundStack: NonNullable<StageState['backgroundStack']> = [];
        let characters: Record<VNID, StageCharacterState> = {};
        let textOverlays: TextOverlay[] = [];
        let imageOverlays: ImageOverlay[] = [];
        let buttonOverlays: ButtonOverlay[] = [];
        let hotSpotOverlays: StageState['hotSpotOverlays'] = [];
        let screen:StageState['screen'] = { shake: { active: false, intensity: 0 }, tint: 'transparent', zoom: 1, panX: 0, panY: 0, overlayEffects: [] as VNScreenOverlayEffect[] };
        let dialogue: StageState['dialogue'] = null;
        let keptLines: any[] = [];
        let movie: StageState['movie'] = null;
        let movies:NonNullable<StageState['movie']>[]=[];
        let flash: StageState['flash'] = null;
        let choices: StageState['choices'] = null;
        let choiceLayout: StageState['choiceLayout'] = undefined;
        let choiceCommandId: StageState['choiceCommandId'] = null;
        let textInput: StageState['textInput'] = null;
        let commandIndicator: StageState['commandIndicator'] = null;
        let currentVariables: StageState['variables'] = {};

        (Object.values(project.variables) as import('../features/variables/types').VNVariable[]).forEach(v => {
            currentVariables[v.id] = v.defaultValue;
        });

        const endIndex = selectedCommandIndex === null ? scene.commands.length : selectedCommandIndex + 1;
        const cursor = (new EventExecution(project, scene.commands.slice(0, endIndex)));
        const globalVariables = normalizeRuntimeValues(project, currentVariables) as StageState['variables'];
        currentVariables = globalVariables;
        function* entries() {
            if (!cursor) {
                yield* walkStagingCommands(scene.commands.slice(0, endIndex), project.commonEvents,
                    call => evaluateConditions(call.conditions, currentVariables));
                return;
            }
            for (let i = 0; i < 10000; i++) {
                const entry = cursor.next(globalVariables); if (!entry) return;
                currentVariables = entry.variables as StageState['variables']; yield entry;
            }
        }
        const nextCeMeta: Record<string, CeMeta> = {};

        for (const entry of entries()) {
            if (entry.ce) nextCeMeta[entry.cmd.id] = entry.ce;
            const command = entry.cmd as any;
            if (!command || !evaluateConditions(command.conditions, currentVariables)) {
                continue;
            }
            if (command.type === CommandType.Dialogue && command.id !== (selectedCommandIndex !== null ? scene.commands[selectedCommandIndex]?.id : undefined) && !command.append) {
                keptLines = advanceKept(keptLines, command, project.ui.dialogueFlow);
            }

            switch (command.type) {
                case CommandType.PlayMovie: {
                    if(command.displayMode !== 'overlay') break;
                    const asset=project.videos[command.videoId] || project.images[command.videoId] || project.backgrounds[command.videoId];
                    const trim=resolveVideoTrim(command,asset);
                    movies=movies.filter(m=>m.sourceCommandId!==command.id);
                    movies.push({videoUrl:(asset as any)?.videoUrl || '',videoName:asset?.name || '',displayMode:'overlay',sourceCommandId:command.id,x:command.x ?? 0,y:command.y ?? 0,width:command.width ?? 100,height:command.height ?? 100,opacity:command.opacity ?? 1,objectFit:command.objectFit || 'cover',loop:command.loop ?? false,layer:command.layer,trimStart:trim.start,trimEnd:trim.end});
                    break;
                }
                case CommandType.StopMovie: movies=[];break;
                case CommandType.SetBackground: {
                    const bgAsset = command.backgroundColor ? null : (
                        project.backgrounds[command.backgroundId] ||
                        project.images?.[command.backgroundId] ||
                        (project.videos?.[command.backgroundId] as any) ||
                        null
                    );
                    const bgIsVid = !!(bgAsset && ((bgAsset as any).isVideo || (bgAsset as any).videoUrl) && !(bgAsset as any).imageUrl);
                    const resolvedBgUrl = command.backgroundColor ? null : (
                        bgIsVid
                            ? ((bgAsset as any)?.videoUrl || null)
                            : ((bgAsset as any)?.imageUrl || (bgAsset as any)?.videoUrl || null)
                    );
                    if (command.stack) {
                        backgroundStack = [
                            ...backgroundStack.filter(p => p.commandId !== command.id),
                            { commandId: command.id, url: resolvedBgUrl, color: command.backgroundColor, parallaxDepth: command.parallaxDepth, layer: command.layer, isVideo: bgIsVid, loop:(command.loop ?? !!(bgAsset as any)?.loop), trimStart: resolveVideoTrim(command,bgAsset).start, trimEnd: resolveVideoTrim(command,bgAsset).end },
                        ];
                    } else {
                        backgroundUrl = resolvedBgUrl;
                        backgroundIsVideo = bgIsVid;
                        backgroundLoop = command.loop ?? !!(bgAsset as any)?.loop;
                        backgroundTrimStart = resolveVideoTrim(command,bgAsset).start;
                        backgroundTrimEnd = resolveVideoTrim(command,bgAsset).end;
                    }
                    break;
                }
                case CommandType.ShowCharacter: {
                    const showCharId = resolveCommandCharacterId(command as any, project, currentVariables) || command.characterId;
                    const charData = project.characters[showCharId];
                    const exprData = charData ? expressionToShow(project, command, charData) : undefined;
                    if (charData && exprData) {
                        const { layerSelections: sel, poseId: showPoseId } = prepareResolvedCharacterLook(charData, exprData, project,
                            Object.fromEntries(Object.entries(currentVariables).filter(([, value]) => value !== '')), command, characters[showCharId]);
                        const { imageUrls, imageBoxes } = buildStagingComposite(charData, sel, showPoseId);
                        const keptPosition = command.keepPosition && characters[showCharId]
                            ? characters[showCharId].position
                            : command.position;
                        characters[showCharId] = { charId: showCharId, layer: command.layer, position: keptPosition, imageUrls, ...(imageBoxes ? { imageBoxes } : {}), transition: command.transition, sourceCommandId: command.id, scale: command.scale, inverted: command.inverted, rotation: command.rotation, flipY: command.flipY, contentBox: command.contentBox, layerSelections: sel, ...(showPoseId ? { poseId: showPoseId } : {}) } as any;
                    }
                    break;
                }
                case CommandType.HideCharacter: {
                    const hideCharId = resolveCommandCharacterId(command as any, project, currentVariables) || command.characterId;
                    delete characters[hideCharId];
                    break;
                }
                case CommandType.MoveCharacter: {
                    const moveCharId = resolveCommandCharacterId(command as any, project, currentVariables) || command.characterId;
                    const mc = characters[moveCharId];
                    if (mc) {
                        const isSelectedMove = selectedCommandIndex !== null && scene.commands[selectedCommandIndex]?.id === command.id;
                        characters[moveCharId] = {
                            ...mc,
                            position: command.toPosition,
                            ...(command.scale !== undefined ? { scale: command.scale } : {}),
                            ...(command.rotation !== undefined ? { rotation: command.rotation } : {}),
                            ...(isSelectedMove ? { sourceCommandId: command.id } : {}),
                        };
                    }
                    break;
                }
                case CommandType.SetCharacterLayer: {
                    const layerCharId = resolveCommandCharacterId(command as any, project, currentVariables) || command.characterId;
                    const cur = characters[layerCharId];
                    const cData = project.characters[layerCharId];
                    if (cur && cData) {
                        const sel: Record<string, string | null> = { ...((cur as any).layerSelections || {}) };
                        (command.layers || []).forEach(({ layerId, assetId }) => { sel[layerId] = assetId || null; });
                        const curPoseId = resolvePoseId(cData, (cur as any).poseId);
                        const { imageUrls, imageBoxes } = buildStagingComposite(cData, sel, curPoseId);
                        characters[layerCharId] = { ...cur, imageUrls, imageBoxes, layerSelections: sel } as any;
                    }
                    break;
                }
                case CommandType.SetCharacterPose: {
                    const poseCharId = resolveCommandCharacterId(command as any, project, currentVariables) || command.characterId;
                    const cur = characters[poseCharId];
                    const cData = project.characters[poseCharId];
                    if (cur && cData) {
                        const newPoseId = resolvePoseId(cData, command.characterSource === 'player' && command.playerPoseIds?.[poseCharId] !== undefined ? command.playerPoseIds[poseCharId] ?? undefined : command.poseId);
                        const sel: Record<string, string | null> = { ...((cur as any).layerSelections || {}) };
                        const { imageUrls, imageBoxes } = buildStagingComposite(cData, sel, newPoseId);
                        characters[poseCharId] = { ...cur, imageUrls, imageBoxes, ...(newPoseId ? { poseId: newPoseId } : { poseId: undefined }) } as any;
                    }
                    break;
                }
                case CommandType.SetVariable:
                    const variable = cursor?.definitions[command.variableId] ?? project.variables[command.variableId];
                    if (variable) {
                        const currentVal = currentVariables[command.variableId];
                        const isRandomOp = command.operator === 'random' || command.operator === 'addRandom' || command.operator === 'subtractRandom';
                        let newVal: string | number | boolean;
                        if (cursor) {
                            newVal = resolveVariableWrite(project, command, currentVariables, () => 0.5) ?? currentVal;
                        } else if (isRandomOp) {
                            newVal = variable.type === 'number' ? Number(command.value) || 0
                                : variable.type === 'boolean' ? String(command.value).toLowerCase() === 'true'
                                : String(command.value);
                        } else {
                            const { effectiveOperator, wasCoerced } = normalizeSetVariableOperatorByType(variable.type, variable.name, command.operator);
                            const changeValue = resolveSetVariableValue(command, currentVariables);
                            newVal = calculateVariableValue(
                                effectiveOperator, variable.type, currentVal, changeValue,
                                command.randomMin, command.randomMax,
                                wasCoerced ? command.operator : undefined,
                                (variable as any).min, (variable as any).max,
                                diceOf(command as any)
                            );
                        }
                        currentVariables[command.variableId] = newVal;
                        if (cursor && !cursor.write(command.variableId, newVal)) globalVariables[command.variableId] = newVal;
                    }
                    break;
                case CommandType.TintScreen: screen.tint = command.color; screen.tintOpacity=command.opacity ?? 100; screen.tintOpacityVariableId=command.opacityVariableId; break;
                case CommandType.SetScreenOverlayEffect: screen.overlayEffects=upsertOverlayEffect(screen.overlayEffects,{...command,type:command.effectType}); break;
                case CommandType.ColorGrade: {
                    const cg: any = command;
                    const grade = cg.clear ? undefined : {
                        tintColor: cg.tintColor, tintStrength: cg.tintStrength ?? 0,
                        brightness: cg.brightness ?? 0, saturation: cg.saturation ?? 100,
                        durationSec: 0,
                    };
                    if (cg.target === 'character' && cg.characterId) {
                        const ch = characters[cg.characterId];
                        if (ch) (ch as any).grade = grade;
                    } else if (cg.target === 'background') (screen as any).backgroundGrade = grade;
                    else (screen as any).sceneGrade = grade;
                    break;
                }
                case CommandType.PanZoomScreen: screen.zoom = command.zoom; screen.panX = command.panX; screen.panY = command.panY; break;
                case CommandType.ResetScreenEffects: screen = { ...screen, tint: 'transparent', tintOpacity:100, tintOpacityVariableId:undefined, overlayEffects:[], zoom: 1, panX: 0, panY: 0, backgroundGrade: undefined, sceneGrade: undefined } as any; break;
                case CommandType.ShowText:
                    textOverlays.push({
                        id: command.id, layer: command.layer, text: command.text, x: command.x, y: command.y,
                        fontSize: command.fontSize, fontFamily: cssFontFamily(command.fontFamily), color: command.color,
                        width: command.width, height: command.height, textAlign: command.textAlign, verticalAlign: command.verticalAlign,
                        fontWeight: command.fontWeight, fontStyle: command.fontStyle, letterSpacing: command.letterSpacing,
                        textShadow: command.textShadow, textGradient: command.textGradient, textBorder: command.textBorder,
                        rotation: command.rotation, flipX: command.flipX, flipY: command.flipY,
                        ...(command.scroll && command.height ? { scroll: command.scroll } : {}),
                    });
                    break;
                case CommandType.HideText:
                    textOverlays = textOverlays.filter(o => o.id !== command.targetCommandId);
                    break;
                case CommandType.ShowImage:
                    const imageUrl = project.images[command.imageId]?.imageUrl || project.backgrounds[command.imageId]?.imageUrl;
                    if (imageUrl) {
                        imageOverlays.push({
                            id: command.id, layer: command.layer, imageUrl, x: command.x, y: command.y,
                            width: command.width, height: command.height, rotation: command.rotation, opacity: command.opacity,
                            scaleX: command.scaleX ?? 1, scaleY: command.scaleY ?? 1,
                            flipX: command.flipX, flipY: command.flipY, fitToContent: command.fitToContent,
                            contentBox: command.contentBox,
                        });
                    }
                    break;
                case CommandType.HideImage:
                    imageOverlays = imageOverlays.filter(o => o.id !== command.targetCommandId);
                    break;
                case CommandType.ShowButton:
                    if (evaluateConditions(command.showConditions, currentVariables)) {
                        const buttonCmd = command as ShowButtonCommand;
                        const resolveBtnAsset = (asset?: { type: 'image' | 'video'; id: VNID } | null): string | undefined => {
                            if (!asset?.id) return undefined;
                            const id = asset.id;
                            return project.backgrounds[id]?.videoUrl || project.backgrounds[id]?.imageUrl ||
                                   project.images?.[id]?.videoUrl || project.images?.[id]?.imageUrl ||
                                   project.videos[id]?.videoUrl || undefined;
                        };
                        const imageUrl = resolveBtnAsset(buttonCmd.image);
                        const hoverImageUrl = resolveBtnAsset(buttonCmd.hoverImage);
                        buttonOverlays.push({
                            id: buttonCmd.id,
                            layer: buttonCmd.layer,
                            text: buttonCmd.text,
                            x: buttonCmd.x,
                            y: buttonCmd.y,
                            anchorX: authoredNumber(project, buttonCmd.anchorX, 0.5),
                            anchorY: authoredNumber(project, buttonCmd.anchorY, 0.5),
                            width: authoredNumber(project, buttonCmd.width, 20),
                            height: authoredNumber(project, buttonCmd.height, 8),
                            backgroundColor: buttonCmd.backgroundColor || '#6366f1',
                            textColor: buttonCmd.textColor || '#ffffff',
                            fontSize: authoredNumber(project, buttonCmd.fontSize, 18),
                            fontWeight: buttonCmd.fontWeight || 'normal',
                            textAlign: buttonCmd.textAlign || 'center',
                            paddingX: buttonCmd.paddingX ?? 0,
                            borderRadius: authoredNumber(project, buttonCmd.borderRadius, 8),
                            imageUrl,
                            hoverImageUrl,
                            imageSizing: buttonCmd.imageSizing,
                            rotation: buttonCmd.rotation, flipX: buttonCmd.flipX, flipY: buttonCmd.flipY,
                            contentBox: buttonCmd.contentBox,
                        });
                    }
                    break;
                case CommandType.ShowItem:
                    if (evaluateConditions(command.showConditions, currentVariables)) {
                        const itemCmd = command as ShowItemCommand;
                        const item = project.items?.[itemCmd.itemId];
                        const visual = itemCmd.image || item?.icon || null;
                        const resolveItemAsset = (asset?: { type: 'image' | 'video'; id: VNID } | null): string | undefined => {
                            if (!asset?.id) return undefined;
                            const id = asset.id;
                            return project.backgrounds[id]?.videoUrl || project.backgrounds[id]?.imageUrl ||
                                   project.images?.[id]?.videoUrl || project.images?.[id]?.imageUrl ||
                                   project.videos[id]?.videoUrl || undefined;
                        };
                        buttonOverlays.push({
                            id: itemCmd.id,
                            layer: itemCmd.layer,
                            text: '',
                            x: itemCmd.x,
                            y: itemCmd.y,
                            anchorX: itemCmd.anchorX ?? 0.5,
                            anchorY: itemCmd.anchorY ?? 0.5,
                            width: authoredNumber(project, itemCmd.width, 10),
                            height: authoredNumber(project, itemCmd.height, 10),
                            backgroundColor: 'transparent',
                            textColor: '#ffffff',
                            fontSize: 0,
                            fontWeight: 'normal',
                            textAlign: 'center',
                            paddingX: 0,
                            borderRadius: 0,
                            opacity: itemCmd.opacity,
                            imageUrl: resolveItemAsset(visual),
                            hoverImageUrl: resolveItemAsset(itemCmd.hoverImage),
                            imageSizing: itemCmd.imageSizing,
                            rotation: itemCmd.rotation, flipX: itemCmd.flipX, flipY: itemCmd.flipY,
                        });
                    }
                    break;
                case CommandType.HideButton:
                    buttonOverlays = buttonOverlays.filter(o => o.id !== command.buttonId);
                    break;
                case CommandType.ShowHotSpot:
                    if (evaluateConditions(command.conditions, currentVariables)) {
                        hotSpotOverlays.push({
                            id: command.id, name: command.name, x: command.x, y: command.y,
                            width: command.width, height: command.height, shape: command.shape,
                            points: command.points,
                            trigger: command.trigger, visible: command.visible, highlightColor: command.highlightColor,
                            rotation: (command as any).rotation, flipX: (command as any).flipX, flipY: (command as any).flipY,
                        });
                    }
                    break;
                case CommandType.HideHotSpot:
                    hotSpotOverlays = hotSpotOverlays.filter(o => o.id !== command.targetCommandId);
                    break;
            }
        }
        if (cursor) currentVariables = globalVariables;

        const currentCommand = selectedCommandIndex !== null ? scene.commands[selectedCommandIndex] : null;

        if (currentCommand && evaluateConditions(currentCommand.conditions, currentVariables)) {
            switch (currentCommand.type) {
                case CommandType.Dialogue: {
                    const resolvedId = resolveCommandCharacterId(currentCommand, project, currentVariables) || currentCommand.characterId;
                    const resolved = resolvedId ? project.characters[resolvedId] : null;
                    const stacked = currentCommand.textEffects !== undefined || resolved?.textEffects !== undefined || resolved?.nameTextEffects !== undefined;
                    const characterId = stacked ? resolvedId : currentCommand.characterId;
                    const char = characterId ? project.characters[characterId] : null;
                    const playerName = stacked && currentCommand.characterSource === 'player' ? resolvePlayerCharacterName(project, currentVariables) : null;
                    dialogue = { characterName: playerName || resolveCharacterDisplayName(stripDialogueTextCodes(char?.name || '', char?.nameTextEffectGroups), currentVariables, project) || 'Narrator', characterColor: char?.color || '#FFFFFF', characterId: characterId || null, text: `${(currentCommand as any).append ? '… ' : ''}${currentCommand.text}`, ...resolvedTextEffectFields(currentCommand, char), ...(currentCommand.textEffectGroups !== undefined ? {textEffectGroups:currentCommand.textEffectGroups} : {}), ...(char?.nameTextEffects !== undefined || char?.nameTextEffectGroups !== undefined ? { nameTextEffects: char.nameTextEffects, nameEffectSpans: playerName ? undefined : processDialogueText(char.name || '', s => resolveCharacterDisplayName(s, currentVariables, project) || '', char.nameTextEffectGroups).effectSpans } : {}), textEffectKey: currentCommand.id, ...((currentCommand as any).thought ? { thought: true } : {}), ...((currentCommand as any).textboxThemeId ? { textboxThemeId: (currentCommand as any).textboxThemeId } : {}) };
                    break;
                }
                case CommandType.Choice:
                    choices = currentCommand.options.filter(opt => evaluateConditions(opt.conditions, currentVariables));
                    choiceLayout = currentCommand.layout;
                    choiceCommandId = currentCommand.id;
                    break;
                case CommandType.PlayMovie: {
                    const movieCmd = currentCommand as PlayMovieCommand;
                    const videoAsset = (project.videos[movieCmd.videoId]
                        || (project.backgrounds as any)[movieCmd.videoId]
                        || (project.images as any)?.[movieCmd.videoId]) as any;
                    const videoUrl = videoAsset?.videoUrl || null;
                    movie = {
                        videoUrl: videoUrl || '',
                        videoName: videoAsset?.name || 'N/A',
                        displayMode: movieCmd.displayMode || 'fullscreen',
                        x: movieCmd.x ?? 0,
                        y: movieCmd.y ?? 0,
                        width: movieCmd.width ?? 100,
                        height: movieCmd.height ?? 100,
                        opacity: movieCmd.opacity ?? 1,
                        objectFit: movieCmd.objectFit || 'cover',
                        sourceCommandId: movieCmd.id,
                        trimStart: resolveVideoTrim(movieCmd,videoAsset).start,
                        trimEnd: resolveVideoTrim(movieCmd,videoAsset).end,
                        loop:movieCmd.loop ?? false,layer:movieCmd.layer,
                    };
                    break;
                }
                case CommandType.FlashScreen:
                    flash = { color: currentCommand.color };
                    break;
                case CommandType.SetVariable:
                case CommandType.PlayMusic:
                case CommandType.PlaySoundEffect:
                case CommandType.StopMusic:
                case CommandType.StopMovie:
                case CommandType.Jump:
                case CommandType.Wait:
                    commandIndicator = { type: currentCommand.type, details: '' };
                    break;
                case CommandType.TextInput: {
                    const tiCmd = currentCommand as TextInputCommand;
                    textInput = { prompt: tiCmd.prompt || 'Enter text…', placeholder: tiCmd.placeholder };
                    commandIndicator = { type: currentCommand.type, details: '' };
                    break;
                }
            }
        }

        setStageState({ backgroundUrl, backgroundIsVideo, backgroundLoop, backgroundTrimStart, backgroundTrimEnd, backgroundStack, characters, textOverlays, imageOverlays, buttonOverlays, hotSpotOverlays, screen:{...screen,overlayEffects:screen.overlayEffects.filter(e=>evaluateConditions(e.conditions,currentVariables))}, dialogue, keptDialogue: keptLines.length ? keptLines.map((k: any) => {
            const char = k.characterId ? project.characters[k.characterId] : null;
            return { characterName: resolveCharacterDisplayName(stripDialogueTextCodes(char?.name || '', char?.nameTextEffectGroups), currentVariables, project) || 'Narrator',
                characterColor: char?.color || '#FFFFFF', characterId: k.characterId || null, text: k.text, textEffectKey: k.id,
                ...(k.thought ? { thought: true } : {}), ...(k.textboxThemeId ? { textboxThemeId: k.textboxThemeId } : {}) };
        }) : undefined, movie, movies: movie?.displayMode === 'fullscreen' ? [movie] : movies, flash, choices, choiceLayout, choiceCommandId, textInput, commandIndicator, variables: currentVariables });
        setCeMeta(nextCeMeta);

    }, [activeSceneId, selectedCommandIndex, project]);

    type DragKind = 'character' | 'text' | 'image' | 'button' | 'hotspot' | 'movie';
    const [overlayDrag, setOverlayDrag] = useState<{
        kind: DragKind;
        overlayId: string;
        sourceCommandId: string;
        startMouseX: number;
        startMouseY: number;
        startPosX: number;
        startPosY: number;
        startVisualRect?: { x: number; y: number; width: number; height: number };
    } | null>(null);
    const [overlayDragOffset, setOverlayDragOffset] = useState<{ x: number; y: number } | null>(null);
    const overlayDragOffsetRef = useRef<{ x: number; y: number } | null>(null);

    const [overlayResize, setOverlayResize] = useState<{
        kind: DragKind;
        overlayId: string;
        sourceCommandId: string;
        startMouseX: number;
        startMouseY: number;
        startW: number;
        startH: number;
        corner?: string;
        start?: CornerResizeStart;
        keepRatio?: boolean;
    } | null>(null);
    const [overlayResizeSize, setOverlayResizeSize] = useState<{ width: number; height: number; x?: number; y?: number } | null>(null);
    const overlayResizeSizeRef = useRef<{ width: number; height: number; x?: number; y?: number } | null>(null);

    const selectBySourceId = useCallback((sourceCommandId: string) => {
        if (!onSelectCommand) return;
        const cmds = project.scenes[activeSceneId]?.commands || [];
        const idx = cmds.findIndex((c: VNCommand) => c.id === sourceCommandId);
        if (idx >= 0) { onSelectCommand(idx); return; }
        const callId = ceMeta[sourceCommandId]?.callCommandId;
        if (!callId) return;
        const callIdx = cmds.findIndex((c: VNCommand) => c.id === callId);
        if (callIdx >= 0) onSelectCommand(callIdx);
    }, [onSelectCommand, project.scenes, activeSceneId, ceMeta]);

    const measureStageRect = useCallback((el: HTMLElement): { x: number; y: number; width: number; height: number } | undefined => {
        const stage = roomRef.current ?? stageRef.current;
        if (!stage) return undefined;
        const sr = stage.getBoundingClientRect();
        if (!sr.width || !sr.height) return undefined;
        const r = el.getBoundingClientRect();
        return { x: ((r.left - sr.left) / sr.width) * 100, y: ((r.top - sr.top) / sr.height) * 100, width: (r.width / sr.width) * 100, height: (r.height / sr.height) * 100 };
    }, []);

    const handleOverlayResizeMouseDown = useCallback((e: React.MouseEvent, kind: DragKind, overlayId: string, width: number, height: number, sourceCommandId?: string, corner?: string) => {
        e.preventDefault();
        e.stopPropagation();
        releaseFieldFocus();
        setOverlayResize({
            kind,
            overlayId,
            sourceCommandId: sourceCommandId ?? overlayId,
            startMouseX: e.clientX,
            startMouseY: e.clientY,
            startW: width,
            startH: height,
            corner,
        });
        setOverlayResizeSize(null);
    }, []);

    const handleCharMouseDown = useCallback((e: React.MouseEvent, char: StageCharacterState) => {
        if (!char.sourceCommandId) return;
        const cb = char.contentBox;
        if (cb && (cb.left > 0.005 || cb.top > 0.005 || cb.right > 0.005 || cb.bottom > 0.005)) {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
                if (fx < cb.left || fx > 1 - cb.right || fy < cb.top || fy > 1 - cb.bottom) return;
            }
        }
        e.preventDefault();
        e.stopPropagation();
        selectBySourceId(char.sourceCommandId);
        const isCustom = typeof char.position === 'object';
        const presetToCoords: Record<string, { x: number; y: number }> = {
            'left': { x: 25, y: 10 }, 'center': { x: 50, y: 10 }, 'right': { x: 75, y: 10 },
            'off-left': { x: -25, y: 10 }, 'off-right': { x: 125, y: 10 },
        };
        let startPos = isCustom
            ? (char.position as { x: number; y: number })
            : (presetToCoords[char.position as string] || { x: 50, y: 10 });
        if (!isCustom && stageSize.width > 0) {
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const halfWidthPct = (rect.width / stageSize.width) * 100 / 2;
            startPos = { x: startPos.x - halfWidthPct, y: startPos.y };
        }
        setOverlayDrag({
            kind: 'character',
            overlayId: char.charId,
            sourceCommandId: char.sourceCommandId,
            startMouseX: e.clientX,
            startMouseY: e.clientY,
            startPosX: startPos.x,
            startPosY: startPos.y,
            startVisualRect: measureStageRect(e.currentTarget as HTMLElement),
        });
        setOverlayDragOffset(null);
    }, [stageSize, selectBySourceId, measureStageRect]);

    const handleOverlayMouseDown = useCallback((e: React.MouseEvent, kind: DragKind, id: string, x: number, y: number, cb?: VNContentBox) => {
        if (cb && (cb.left > 0.005 || cb.top > 0.005 || cb.right > 0.005 || cb.bottom > 0.005)) {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
                if (fx < cb.left || fx > 1 - cb.right || fy < cb.top || fy > 1 - cb.bottom) return;
            }
        }
        e.preventDefault();
        e.stopPropagation();
        selectBySourceId(id);
        setOverlayDrag({
            kind,
            overlayId: id,
            sourceCommandId: id,
            startMouseX: e.clientX,
            startMouseY: e.clientY,
            startPosX: x,
            startPosY: y,
            startVisualRect: measureStageRect(e.currentTarget as HTMLElement),
        });
        setOverlayDragOffset(null);
    }, [selectBySourceId, measureStageRect]);

    const startCornerResize = useCallback((e: React.MouseEvent, kind: DragKind, id: string, corner: ResizeCorner, o: {
        x: number; y: number; ax?: number; ay?: number; box?: VNContentBox; rotation?: number;
        scaleX?: number; scaleY?: number; size?: { width: number; height: number }; keepRatio?: boolean;
    }) => {
        let size = o.size;
        if (!size) {
            const el = (e.currentTarget as HTMLElement).parentElement;
            const parent = el?.offsetParent as HTMLElement | null;
            if (!el) return;
            const pw = parent?.offsetWidth || stageSize.width || 1, ph = parent?.offsetHeight || stageSize.height || 1;
            size = { width: (el.offsetWidth / pw) * 100, height: (el.offsetHeight / ph) * 100 };
        }
        handleOverlayResizeMouseDown(e, kind, id, size.width, size.height, id, corner);
        setOverlayResize(r => r && ({
            ...r,
            keepRatio: o.keepRatio,
            start: {
                corner, w: size!.width, h: size!.height, x: o.x, y: o.y, ax: o.ax ?? 0.5, ay: o.ay ?? 0.5,
                box: o.box, rotation: o.rotation, scaleX: o.scaleX, scaleY: o.scaleY,
                stageW: stageSize.width || 1, stageH: stageSize.height || 1,
            },
        }));
    }, [stageSize, handleOverlayResizeMouseDown]);

    const [rotateDrag, setRotateDrag] = useState<{
        kind: DragKind; overlayId: string; sourceCommandId: string;
        pivotX: number; pivotY: number; startAngle: number; startRotation: number;
        frame: { left: number; top: number; width: number; height: number };
    } | null>(null);
    const [rotateLive, setRotateLive] = useState<{ deg: number; x: number; y: number } | null>(null);
    const rotateLiveRef = useRef<number | null>(null);
    const startRotate = useCallback((e: React.MouseEvent, kind: DragKind, overlayId: string, rotation: number | undefined, sourceCommandId?: string) => {
        e.preventDefault();
        e.stopPropagation();
        releaseFieldFocus();
        const el = (e.currentTarget as HTMLElement).parentElement;
        const marker = el?.querySelector(':scope > [data-vn-rotate-pivot]') as HTMLElement | null;
        const p = (marker ?? el)?.getBoundingClientRect();
        const pivotX = p ? p.left + p.width / 2 : e.clientX, pivotY = p ? p.top + p.height / 2 : e.clientY;
        const fr = ((el?.offsetParent as HTMLElement | null) ?? roomRef.current ?? stageRef.current)?.getBoundingClientRect();
        rotateLiveRef.current = null;
        setRotateLive(null);
        setRotateDrag({
            kind, overlayId, sourceCommandId: sourceCommandId ?? overlayId, pivotX, pivotY,
            startAngle: (Math.atan2(e.clientY - pivotY, e.clientX - pivotX) * 180) / Math.PI,
            startRotation: rotation ?? 0,
            frame: { left: fr?.left ?? 0, top: fr?.top ?? 0, width: fr?.width || 1, height: fr?.height || 1 },
        });
    }, []);

    const resolveCommandById = useCallback((commandId: string):
        | { kind: 'scene'; sceneId: VNID; index: number; command: VNCommand }
        | { kind: 'ce'; commonEventId: VNID; index: number; command: VNCommand }
        | null => {
        for (const scene of Object.values(project.scenes) as VNScene[]) {
            const idx = scene.commands.findIndex((c: VNCommand) => c.id === commandId);
            if (idx >= 0) return { kind: 'scene', sceneId: scene.id, index: idx, command: scene.commands[idx] };
        }
        for (const ce of Object.values((project.commonEvents || {}) as Record<string, { id: VNID; commands: VNCommand[] }>)) {
            const idx = (ce.commands || []).findIndex((c: VNCommand) => c.id === commandId);
            if (idx >= 0) return { kind: 'ce', commonEventId: ce.id, index: idx, command: ce.commands[idx] };
        }
        return null;
    }, [project.scenes, project.commonEvents]);

    const applyCommandUpdate = useCallback((commandId: string, updates: Record<string, unknown>) => {
        const found = resolveCommandById(commandId);
        if (!found) return;
        if (found.kind === 'scene') {
            dispatch({ type: 'UPDATE_COMMAND', payload: { sceneId: found.sceneId, commandIndex: found.index, command: { ...found.command, ...updates } } });
        } else {
            dispatch({ type: 'UPDATE_COMMON_EVENT_COMMAND', payload: { commonEventId: found.commonEventId, commandIndex: found.index, updates } });
        }
    }, [resolveCommandById, dispatch]);

    const [traceCommandId, setTraceCommandId] = useState<string | null>(null);
    useEffect(() => subscribeTrace((target: TraceTarget) => {
        if (target.kind === 'scene-command' && resolveCommandById(target.commandId)) {
            setTraceCommandId(target.commandId);
        }
    }), [resolveCommandById]);

    const commitCharScale = useCallback((sourceCommandId: string, scale: number) => {
        applyCommandUpdate(sourceCommandId, { scale });
    }, [applyCommandUpdate]);

    const commitCharFit = useCallback((sourceCommandId: string, mode: 'height' | 'width', box?: VNContentBox) => {
        const placement = computeCharacterFitPlacement(mode, stageSize, box);
        applyCommandUpdate(sourceCommandId, { scale: placement.scale, position: { x: placement.x, y: placement.y } });
    }, [applyCommandUpdate, stageSize]);

    const commitContentBox = useCallback((sourceCommandId: string, box: VNContentBox | undefined) => {
        applyCommandUpdate(sourceCommandId, { contentBox: box });
    }, [applyCommandUpdate]);
    const trimContentBox = useCallback(async (sourceCommandId: string, imageUrl: string | undefined, boxAspect: number) => {
        if (!imageUrl) return;
        const box = await computeAlphaBounds(imageUrl, { boxAspect });
        if (box) commitContentBox(sourceCommandId, box);
    }, [commitContentBox]);

    const [overlaySnapGuides, setOverlaySnapGuides] = useState<SnapGuide[]>([]);
    const [snapEnabled, setSnapEnabled] = useState<boolean>(() => {
        try { return localStorage.getItem('flourish:stagingSnap') !== 'off'; } catch { return true; }
    });
    useEffect(() => {
        try { localStorage.setItem('flourish:stagingSnap', snapEnabled ? 'on' : 'off'); } catch {  }
    }, [snapEnabled]);
    const [chromeCollapsed, setChromeCollapsed] = useState<boolean>(() => {
        try { return localStorage.getItem('flourish:stagingChromeCollapsed') === '1'; } catch { return false; }
    });
    useEffect(() => {
        try { localStorage.setItem('flourish:stagingChromeCollapsed', chromeCollapsed ? '1' : '0'); } catch {  }
    }, [chromeCollapsed]);
    const [showHudOverlays, setShowHudOverlays] = useState<boolean>(() => {
        try { return localStorage.getItem('flourish:stagingShowHudOverlays') !== 'off'; } catch { return true; }
    });
    const toggleHudOverlays = () => setShowHudOverlays(s => {
        try { localStorage.setItem('flourish:stagingShowHudOverlays', s ? 'off' : 'on'); } catch {  }
        return !s;
    });
    const hudInteractiveElements = React.useMemo(() => {
        const hudId = project.ui?.gameHudScreenId;
        const hud = hudId ? project.uiScreens?.[hudId] : null;
        if (!hud) return [];
        return (Object.values(hud.elements || {}) as any[]).filter(el =>
            el.type === 'HotSpot' || el.type === 'Button' || el.type === 'draggableImageElement'
            || el.interactive === true || el.draggable === true
        );
    }, [project.ui?.gameHudScreenId, project.uiScreens]);

    type OverlayMetaEntry = { rect: SnapRect; fullW: number; fullH: number; anchor: 'center' | 'topleft'; box?: VNContentBox };
    const overlayMeta = React.useMemo(() => {
        const map = new Map<string, OverlayMetaEntry>();
        const RW = 1280, RH = 720;
        const add = (id: string, fullX: number, fullY: number, w: number, h: number, anchor: 'center' | 'topleft', box?: VNContentBox) => {
            map.set(id, { rect: insetRect({ x: fullX, y: fullY, width: w, height: h }, box), fullW: w, fullH: h, anchor, box });
        };
        for (const o of stageState.textOverlays) {
            const w = o.width ? (o.width / RW) * 100 : 0;
            const h = o.height ? (o.height / RH) * 100 : 0;
            add(o.id, o.x - w / 2, o.y - h / 2, w, h, 'center');
        }
        for (const o of stageState.imageOverlays) {
            const w = (o.width / RW) * 100, h = (o.height / RH) * 100;
            add(o.id, o.x - w / 2, o.y - h / 2, w, h, 'center', o.contentBox);
        }
        for (const b of stageState.buttonOverlays) {
            add(b.id, b.x - b.width / 2, b.y - b.height / 2, b.width, b.height, 'center', b.contentBox);
        }
        for (const hs of stageState.hotSpotOverlays) {
            add(hs.id, hs.x, hs.y, hs.width, hs.height, 'topleft');
        }
        const m = stageState.movie;
        if (m && m.objectFit === 'custom' && m.sourceCommandId) {
            add(m.sourceCommandId, m.x ?? 0, m.y ?? 0, m.width ?? 0, m.height ?? 0, 'topleft');
        }
        return map;
    }, [stageState]);

    const characterRects = React.useMemo(() => {
        const map = new Map<string, { rect: SnapRect; fullW: number; fullH: number; leftX: number; box?: VNContentBox }>();
        const sw = stageSize.width || 1, sh = stageSize.height || 1;
        const presetCenters: Record<string, number> = { 'left': 25, 'center': 50, 'right': 75, 'off-left': -25, 'off-right': 125 };
        for (const ch of Object.values(stageState.characters) as StageCharacterState[]) {
            const scale = ch.scale ?? 1;
            const heightPct = 90 * scale;
            const widthPct = ((0.9 * sh * scale * 0.75) / sw) * 100;
            const leftX = typeof ch.position === 'object'
                ? (ch.position as { x: number }).x
                : (presetCenters[ch.position as string] ?? 50) - widthPct / 2;
            const layoutTop = typeof ch.position === 'object' ? (ch.position as { y: number }).y : 10;
            const topY = layoutTop + (90 - heightPct);
            const full = { x: leftX, y: topY, width: widthPct, height: heightPct };
            map.set(ch.charId, { rect: insetRect(full, ch.contentBox), fullW: widthPct, fullH: heightPct, leftX, box: ch.contentBox });
        }
        return map;
    }, [stageState.characters, stageSize]);

    useEffect(() => {
        if (!overlayDrag) return;
        const sw = stageSize.width || 1;
        const sh = stageSize.height || 1;
        const SNAP = 5;
        const boxFor = (id: string) => overlayMeta.get(id)?.box ?? characterRects.get(id)?.box;
        const measuredRects = new Map<string, SnapRect>();
        const stageEl = roomRef.current ?? stageRef.current;
        if (stageEl) {
            const sr = stageEl.getBoundingClientRect();
            if (sr.width && sr.height) {
                stageEl.querySelectorAll('[data-vn-id]').forEach(el => {
                    const id = (el as HTMLElement).dataset.vnId;
                    if (!id) return;
                    const r = (el as HTMLElement).getBoundingClientRect();
                    measuredRects.set(id, { x: ((r.left - sr.left) / sr.width) * 100, y: ((r.top - sr.top) / sr.height) * 100, width: (r.width / sr.width) * 100, height: (r.height / sr.height) * 100 });
                });
            }
        }
        const siblings: SnapRect[] = [];
        if (measuredRects.size > 0) {
            measuredRects.forEach((rect, id) => { if (id !== overlayDrag.overlayId) siblings.push(insetRect(rect, boxFor(id))); });
        } else {
            overlayMeta.forEach((v, key) => { if (key !== overlayDrag.overlayId) siblings.push(v.rect); });
            characterRects.forEach((r, key) => { if (key !== overlayDrag.overlayId) siblings.push(r.rect); });
        }
        const meta = overlayMeta.get(overlayDrag.overlayId);
        const measuredSelf = measuredRects.get(overlayDrag.overlayId);
        const onMove = (e: MouseEvent) => {
            const dx = ((e.clientX - overlayDrag.startMouseX) / sw) * 100;
            const dy = ((e.clientY - overlayDrag.startMouseY) / sh) * 100;
            let nx = overlayDrag.startPosX + dx;
            let ny = overlayDrag.startPosY + dy;
            if (e.shiftKey) {
                nx = Math.round(nx / SNAP) * SNAP;
                ny = Math.round(ny / SNAP) * SNAP;
                setOverlaySnapGuides([]);
            } else if (snapEnabled && !e.altKey && (measuredSelf || overlayDrag.startVisualRect)) {
                const svr = measuredSelf || overlayDrag.startVisualRect!;
                const box = boxFor(overlayDrag.overlayId);
                const visual = { x: svr.x + dx, y: svr.y + dy, width: svr.width, height: svr.height };
                const content = insetRect(visual, box);
                const res = snapRect(content, siblings, { mode: 'move' });
                nx += res.rect.x - content.x;
                ny += res.rect.y - content.y;
                setOverlaySnapGuides(res.guides.map(g => ({ ...g, span: undefined })));
            } else if (snapEnabled && !e.altKey && overlayDrag.kind === 'character') {
                const dragged = characterRects.get(overlayDrag.overlayId);
                const fullW = dragged?.fullW ?? 0, fullH = dragged?.fullH ?? 0;
                const charSiblings: SnapRect[] = [];
                overlayMeta.forEach(v => charSiblings.push(v.rect));
                characterRects.forEach((r, k) => { if (k !== overlayDrag.overlayId) charSiblings.push(r.rect); });
                const visualTop = ny + 90 - fullH;
                const content = insetRect({ x: nx, y: visualTop, width: fullW, height: fullH }, dragged?.box);
                const res = snapRect(content, charSiblings, { mode: 'move' });
                nx += res.rect.x - content.x;
                ny += res.rect.y - content.y;
                setOverlaySnapGuides(res.guides.map(g => ({ ...g, span: undefined })));
            } else if (snapEnabled && !e.altKey && meta) {
                const ftl = meta.anchor === 'center'
                    ? { x: nx - meta.fullW / 2, y: ny - meta.fullH / 2 }
                    : { x: nx, y: ny };
                const content = insetRect({ x: ftl.x, y: ftl.y, width: meta.fullW, height: meta.fullH }, meta.box);
                const res = snapRect(content, siblings, { mode: 'move' });
                nx += res.rect.x - content.x;
                ny += res.rect.y - content.y;
                setOverlaySnapGuides(res.guides);
            } else {
                setOverlaySnapGuides([]);
            }
            nx = Math.round(nx * 10) / 10;
            ny = Math.round(ny * 10) / 10;
            const next = { x: nx, y: ny };
            overlayDragOffsetRef.current = next;
            setOverlayDragOffset(next);
        };
        const onUp = () => {
            const drag = overlayDrag;
            const offset = overlayDragOffsetRef.current;
            if (offset) {
                const newX = offset.x;
                const newY = offset.y;
                const found = resolveCommandById(drag.sourceCommandId);
                if (found) {
                    const cmd = found.command;
                    if (drag.kind === 'character' && cmd.type === CommandType.MoveCharacter) {
                        applyCommandUpdate(drag.sourceCommandId, { toPosition: { x: newX, y: newY } });
                    } else if (drag.kind === 'character') {
                        applyCommandUpdate(drag.sourceCommandId, {
                            position: { x: newX, y: newY },
                            ...((cmd as any).keepPosition ? { keepPosition: undefined } : {}),
                        });
                    } else {
                        applyCommandUpdate(drag.sourceCommandId, { x: newX, y: newY });
                    }
                }
            }
            setOverlayDrag(null);
            setOverlayDragOffset(null);
            overlayDragOffsetRef.current = null;
            setOverlaySnapGuides([]);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    }, [overlayDrag, resolveCommandById, applyCommandUpdate, stageSize, overlayMeta, characterRects, snapEnabled]);

    useEffect(() => {
        if (!overlayResize) return;
        const sw = stageSize.width || 1;
        const sh = stageSize.height || 1;
        const MIN = 1;
        const isCharacter = overlayResize.kind === 'character';
        const onMove = (e: MouseEvent) => {
            const dx = ((e.clientX - overlayResize.startMouseX) / sw) * 100;
            const dy = ((e.clientY - overlayResize.startMouseY) / sh) * 100;
            if (isCharacter) {
                const corner = overlayResize.corner || 'br';
                const sy = corner.includes('t') ? -1 : 1;
                let s = overlayResize.startW + (sy * dy) / 90;
                if (e.shiftKey) s = Math.round(s * 10) / 10;
                s = Math.max(0.1, Math.round(s * 100) / 100);
                const next = { width: s, height: s };
                overlayResizeSizeRef.current = next;
                setOverlayResizeSize(next);
                return;
            }
            if (overlayResize.start) {
                const next = cornerResize(overlayResize.start, e.clientX - overlayResize.startMouseX, e.clientY - overlayResize.startMouseY,
                    { keepRatio: overlayResize.keepRatio || e.shiftKey, min: MIN });
                overlayResizeSizeRef.current = next;
                setOverlayResizeSize(next);
                return;
            }
            const nw = Math.max(MIN, Math.round((overlayResize.startW + dx * 2) * 10) / 10);
            const nh = Math.max(MIN, Math.round((overlayResize.startH + dy * 2) * 10) / 10);
            const next = { width: nw, height: nh };
            overlayResizeSizeRef.current = next;
            setOverlayResizeSize(next);
        };
        const onUp = () => {
            const resize = overlayResize;
            const size = overlayResizeSizeRef.current;
            setOverlayResize(null);
            setOverlayResizeSize(null);
            overlayResizeSizeRef.current = null;
            if (!size) return;
            const pos = size.x != null && size.y != null ? { x: size.x, y: size.y } : {};
            const patch = resize.kind === 'character'
                ? { scale: size.width }
                : (resize.kind === 'image' || resize.kind === 'text')
                    ? { width: Math.round((size.width * 1280) / 100), height: Math.round((size.height * 720) / 100), ...pos }
                    : { width: size.width, height: size.height, ...pos };
            applyCommandUpdate(resize.sourceCommandId, patch);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    }, [overlayResize, applyCommandUpdate, stageSize]);

    useEffect(() => {
        if (!rotateDrag) return;
        const onMove = (e: MouseEvent) => {
            const a = (Math.atan2(e.clientY - rotateDrag.pivotY, e.clientX - rotateDrag.pivotX) * 180) / Math.PI;
            let r = rotateDrag.startRotation + (a - rotateDrag.startAngle);
            r = e.shiftKey ? Math.round(r / 15) * 15 : Math.round(r);
            r = (((r + 180) % 360) + 360) % 360 - 180;
            rotateLiveRef.current = r;
            const f = rotateDrag.frame;
            setRotateLive({ deg: r, x: ((e.clientX - f.left) / f.width) * 100, y: ((e.clientY - f.top) / f.height) * 100 });
        };
        const onUp = () => {
            const d = rotateDrag, r = rotateLiveRef.current;
            setRotateDrag(null);
            setRotateLive(null);
            rotateLiveRef.current = null;
            if (r == null || r === d.startRotation) return;
            applyCommandUpdate(d.sourceCommandId, { rotation: r });
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    }, [rotateDrag, applyCommandUpdate]);

    useEffect(() => {
        const NUDGE_TYPES = new Set<CommandType>([CommandType.ShowImage, CommandType.ShowText, CommandType.ShowButton, CommandType.ShowItem, CommandType.ShowHotSpot, CommandType.ShowCharacter]);
        const onKey = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
            if (selectedCommandIndex === null) return;
            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            const target = e.target as HTMLElement;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
            const scene = project.scenes[activeSceneId];
            const cmd: any = scene?.commands[selectedCommandIndex];
            if (!cmd || !NUDGE_TYPES.has(cmd.type)) return;
            const isChar = cmd.type === CommandType.ShowCharacter;
            if (isChar && (typeof cmd.position !== 'object' || !cmd.position)) return;
            e.preventDefault();
            const step = e.shiftKey ? 2 : 0.5;
            const ddx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
            const ddy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
            const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)) * 100) / 100;
            const command = isChar
                ? { ...cmd, position: { x: clamp((cmd.position.x ?? 50) + ddx), y: clamp((cmd.position.y ?? 80) + ddy) } }
                : { ...cmd, x: clamp((cmd.x ?? 50) + ddx), y: clamp((cmd.y ?? 50) + ddy) };
            dispatch({ type: 'UPDATE_COMMAND', payload: { sceneId: activeSceneId, commandIndex: selectedCommandIndex, command } },
                { group: `nudge:${activeSceneId}:${cmd.id}`, withinMs: 1000 });
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [project, activeSceneId, selectedCommandIndex, dispatch]);

    const getPositionStyle = (position: VNPosition): React.CSSProperties => {
        if (typeof position === 'object') {
            return { left: `${position.x}%`, top: `${position.y}%` };
        }
        const presetStyles: Record<VNPositionPreset, React.CSSProperties> = {
            'left': { top: '10%', left: '25%', transform: 'translate(-50%, 0)' },
            'center': { top: '10%', left: '50%', transform: 'translate(-50%, 0)' },
            'right': { top: '10%', left: '75%', transform: 'translate(-50%, 0)' },
            'off-left': { top: '10%', left: '-25%', transform: 'translate(-50%, 0)' },
            'off-right': { top: '10%', left: '125%', transform: 'translate(-50%, 0)' },
        };
        return presetStyles[position];
    };
    
    const { dialogue: currentDialogue, choices: currentChoices, variables: currentVariables } = stageState;

    const canvasRainbowActive = !!currentDialogue && currentDialogue.textEffects === undefined && (
        (currentDialogue as any).textEffect?.type === 'rainbow' || /\[rainbow/i.test(currentDialogue.text || '')
    );
    useRainbowTick(canvasRainbowActive, 100);

    const dialogueBoxImageUrl = project.ui.dialogueBoxImage 
        ? (project.images[project.ui.dialogueBoxImage.id]?.imageUrl || project.backgrounds[project.ui.dialogueBoxImage.id]?.imageUrl)
        : null;

    const dialogueBorderImageUrl = project.ui.dialogueBoxBorderImage
        ? (project.images[project.ui.dialogueBoxBorderImage.id]?.imageUrl || project.backgrounds[project.ui.dialogueBoxBorderImage.id]?.imageUrl)
        : null;
    const dialogueBorderPadding = project.ui.dialogueBorderPadding ?? 12;

    const dialogueBoxWidth = project.ui.dialogueBoxWidth ?? 100;
    const dialogueBoxHeight = project.ui.dialogueBoxHeight || 0;
    const dialogueBoxBottomMargin = project.ui.dialogueBoxBottomMargin ?? 20;
    const dialogueBoxPadding = project.ui.dialogueBoxPadding ?? 20;

    const dialogueSizeMode = project.ui.dialogueBoxSizeMode ?? 'stretch';
    const dialogueSlice = project.ui.dialogueBoxSlice ?? 30;
    const dialogueColor = project.ui.dialogueBoxColor ?? '#0f172a';
    const dialogueOpacity = project.ui.dialogueBoxOpacity ?? 90;
    const dialogueBorderRadius = project.ui.dialogueBoxBorderRadius ?? 8;

    const nameboxImageUrl = project.ui.nameboxImage
        ? (project.images[project.ui.nameboxImage.id]?.imageUrl || project.backgrounds[project.ui.nameboxImage.id]?.imageUrl)
        : null;
    const nameboxColor = project.ui.nameboxColor ?? '#0f172a';
    const nameboxOpacity = project.ui.nameboxOpacity ?? 92;
    const nameboxPadding = project.ui.nameboxPadding ?? 8;
    const nameboxHPadding = project.ui.nameboxHorizontalPadding ?? 14;
    const nameboxBorderRadius = project.ui.nameboxBorderRadius ?? 6;
    const nameboxOffsetX = project.ui.nameboxOffsetX ?? 20;
    const nameboxOffsetY = project.ui.nameboxOffsetY ?? 0;
    const nameboxSizeMode = project.ui.nameboxSizeMode ?? 'stretch';

    const hasCustomDialogueImage = dialogueBoxImageUrl || dialogueBorderImageUrl;

    const inputBoxImageUrl = project.ui.inputBoxImage
        ? (project.images[project.ui.inputBoxImage.id]?.imageUrl || project.backgrounds[project.ui.inputBoxImage.id]?.imageUrl)
        : null;
    const inputBorderImageUrl = (project.ui as any).inputBoxBorderImage
        ? (project.images[(project.ui as any).inputBoxBorderImage.id]?.imageUrl || project.backgrounds[(project.ui as any).inputBoxBorderImage.id]?.imageUrl)
        : null;
    const inputBorderPadding = (project.ui as any).inputBorderPadding ?? 8;
    const inputBoxPadding = project.ui.inputBoxPadding ?? 24;
    const inputSizeMode = project.ui.inputBoxSizeMode ?? 'stretch';
    const inputSlice = project.ui.inputBoxSlice ?? 20;
    const inputColor = project.ui.inputBoxColor ?? '#0f172a';
    const inputOpacity = project.ui.inputBoxOpacity ?? 92;
    const inputBorderRadius = project.ui.inputBoxBorderRadius ?? 8;
    const inputBgColor = hexToRgba(inputColor, inputOpacity);
    const hasCustomInputImage = inputBoxImageUrl || inputBorderImageUrl;

    const qmPosition = project.ui.quickMenuPosition ?? 'above-dialogue';
    const qmColor = project.ui.quickMenuColor ?? '#0f172a';
    const qmOpacity = project.ui.quickMenuOpacity ?? 75;
    const qmBorderRadius = project.ui.quickMenuBorderRadius ?? 4;

    const dialogueBgColor = hexToRgba(dialogueColor, dialogueOpacity);
    const dialogueImageStyle: React.CSSProperties = dialogueBoxImageUrl
        ? buildImageBackgroundStyle(dialogueBoxImageUrl, dialogueSizeMode, dialogueSlice)
        : {};
    const s = (px: number) => `calc(var(--font-scale,1) * ${px}px)`;

    const nameboxBgStyle: React.CSSProperties = nameboxImageUrl
        ? { ...buildImageBackgroundStyle(nameboxImageUrl, nameboxSizeMode), borderRadius: s(nameboxBorderRadius) }
        : { backgroundColor: hexToRgba(nameboxColor, nameboxOpacity), borderRadius: s(nameboxBorderRadius) };

    const gameW = project.gameResolution?.width || 1920;
    const gameH = project.gameResolution?.height || 1080;

    const dialogueHPct = dialogueBoxHeight ? (dialogueBoxHeight * 100 / gameH) : 20;
    const dialogueXPct = project.ui.dialogueBoxX ?? ((100 - dialogueBoxWidth) / 2);
    const bmPct = dialogueBoxBottomMargin * 100 / gameH;
    const _isBottomQmPreset = qmPosition === 'bottom-right' || qmPosition === 'bottom-left';
    const _shouldFloatQm = project.ui.quickMenuFloatOverDialogue ?? false;
    const _qmBottomReservePct = (!_shouldFloatQm && _isBottomQmPreset && project.ui.quickMenuY === undefined)
        ? ((project.ui.quickMenuHeight ?? 4) + 2)
        : 0;
    const dialogueYPct = project.ui.dialogueBoxY ?? (100 - dialogueHPct - bmPct - _qmBottomReservePct);

    const nameWPct = project.ui.nameboxWidth ?? 15;
    const nameHPct = project.ui.nameboxHeight ?? 5;
    const nameXPct = project.ui.nameboxX ?? (dialogueXPct + nameboxOffsetX * 100 / gameW);
    const nameYPct = project.ui.nameboxY ?? (dialogueYPct - nameHPct - nameboxOffsetY * 100 / gameH);

    const inputBoxWidth = project.ui.inputBoxWidth || 0;
    const inputWPct = inputBoxWidth ? (inputBoxWidth * 100 / gameW) : 30;
    const inputHPct = project.ui.inputBoxHeight ? (project.ui.inputBoxHeight * 100 / gameH) : 20;
    const inputXPct = project.ui.inputBoxX ?? (50 - inputWPct / 2);
    const inputYPct = project.ui.inputBoxY ?? 40;

    const qmWPct = project.ui.quickMenuWidth ?? 40;
    const qmHPct = project.ui.quickMenuHeight ?? 4;
    const getQmDefaultPos = () => {
        if (qmPosition === 'top-right') return { x: 100 - qmWPct - 1, y: 1 };
        if (qmPosition === 'top-left') return { x: 1, y: 1 };
        if (qmPosition === 'bottom-right') return { x: 100 - qmWPct - 1, y: 100 - qmHPct - 1 };
        if (qmPosition === 'bottom-left') return { x: 1, y: 100 - qmHPct - 1 };
        if (qmPosition === 'above-dialogue-right') return { x: dialogueXPct + dialogueBoxWidth - qmWPct, y: dialogueYPct - qmHPct - 1 };
        return { x: dialogueXPct, y: dialogueYPct - qmHPct - 1 };
    };
    const qmDefPos = getQmDefaultPos();
    const qmXPct = project.ui.quickMenuX ?? qmDefPos.x;
    const qmYPct = project.ui.quickMenuY ?? qmDefPos.y;

    const textPadTop = project.ui.dialogueTextPaddingTop ?? 0;
    const textPadBot = project.ui.dialogueTextPaddingBottom ?? 0;
    const textPadLeft = project.ui.dialogueTextPaddingLeft ?? 0;
    const textPadRight = project.ui.dialogueTextPaddingRight ?? 0;

    const textSeparate = !!(project.ui as any).dialogueTextSeparate;
    const textFollows = (project.ui as any).dialogueTextFollowsBox ?? true;
    const sepTextX = textFollows
        ? dialogueXPct + ((project.ui as any).dialogueTextX ?? 0)
        : ((project.ui as any).dialogueTextX ?? dialogueXPct);
    const sepTextY = textFollows
        ? dialogueYPct + ((project.ui as any).dialogueTextY ?? 0)
        : ((project.ui as any).dialogueTextY ?? dialogueYPct);
    const sepTextW = (project.ui as any).dialogueTextWidth ?? dialogueBoxWidth;
    const sepTextH = (project.ui as any).dialogueTextHeight ?? dialogueHPct;

    const renderDialogueBox = (dialogue: NonNullable<StageState['dialogue']>, stackIndex = 0) => {
        const themes = (project.textboxThemes || {}) as Record<string, any>;
        const speaker = dialogue.characterId ? project.characters[dialogue.characterId] : null;
        const look = (dialogue.textboxThemeId && themes[dialogue.textboxThemeId])
            || { ...((speaker as any)?.textboxThemeId ? themes[(speaker as any).textboxThemeId] : {}), ...((speaker as any)?.textbox || {}) };
        const boxShape = resolveBoxShape(dialogue.thought, look, project.ui);
        const boxRadius = s(shapeRadius(boxShape, dialogueBorderRadius));
        const stageChars = (stageState.characters || {}) as Record<string, any>;
        const arranged = project.autoArrangeCharacters
            ? computeArrangedPositions(Object.values(stageChars).map(c => ({ id: c.charId, position: c.position })))
            : null;
        const speakerX = dialogue.characterId && stageChars[dialogue.characterId]
            ? speakerStageX(stageChars[dialogue.characterId].position, arranged?.get(dialogue.characterId), stageSize) : null;
        const placed = placeDialogueBox({ x: dialogueXPct, y: dialogueYPct, w: dialogueBoxWidth, h: dialogueHPct }, look, speakerX);
        const boxX = placed?.x ?? dialogueXPct, boxW = placed?.w ?? dialogueBoxWidth, boxH = placed?.h ?? dialogueHPct;
        let boxY = placed?.y ?? dialogueYPct;
        if (stackIndex > 0) {
            const step = (boxH + nameHPct + 1.5) * stackIndex;
            boxY = Math.max(0, Math.min(100 - boxH, boxY + boxH / 2 > 50 ? boxY - step : boxY + step));
        }
        const moved = !!placed || stackIndex > 0;
        const plateX = moved ? boxX + nameboxOffsetX * 100 / gameW : nameXPct;
        const plateY = moved ? boxY - nameHPct - nameboxOffsetY * 100 / gameH : nameYPct;
        const textX = moved ? boxX + ((project.ui as any).dialogueTextX ?? 0) : sepTextX;
        const textY = moved ? boxY + ((project.ui as any).dialogueTextY ?? 0) : sepTextY;
        const textW = moved ? boxW : sepTextW, textH = moved ? boxH : sepTextH;
        const { cleanText: interpolatedText, effectSpans, sizeSpans } = processDialogueText(
            dialogue.text,
            seg => interpolateVariables(seg, currentVariables, project),
            dialogue.textEffectGroups,
        );
        const newFormat = dialogue.textEffectGroups !== undefined || dialogue.textEffects !== undefined || Object.values(project.characters).some((c: any) => c.nameTextEffects !== undefined || c.nameTextEffectGroups !== undefined);
        const cfg = project.ui.dialogueNameMentions;
        const reserved = newFormat ? compileGlossary(project.glossary)?.findMatches(interpolatedText) ?? [] : [];
        const stackGlossary = reserved.map(m => ({ ...m, color: project.glossary?.entries[m.entryId]?.color || project.glossary?.settings?.defaultColor || '#7ee7ff', style: project.glossary?.settings?.highlightStyle || 'underline' as const }));
        const stackMentions = newFormat && cfg?.enabled ? subtractOverlaps(compileNameMentions(project.characters, currentVariables, project)?.findMatches(interpolatedText) ?? [], reserved).map(m => {
            const c = project.characters[m.id];
            return { start: m.start, end: m.end, groupSpans: mentionGroupsOf(c,currentVariables,project,m.start), ...(cfg.useColor !== false && c?.color ? { color: c.color } : {}),
                ...(cfg.useFont !== false && c?.fontFamily ? { fontFamily: cssFontFamily(c.fontFamily) } : {}),
                ...(cfg.bold ? { bold: true } : {}), ...(c?.nameTextEffects !== undefined ? { effects: c.nameTextEffects } : {}),
                ...(mentionEffectOf(c) ? { effect: mentionEffectOf(c) } : {}) };
        }) : undefined;
        const newSpans = stackMentions?.filter(m => m.effect).map(m => ({ start: m.start, end: m.end, effect: m.effect!.type, speed: m.effect!.speed, intensity: m.effect!.intensity })) ?? [];
        const renderedEffectSpans = newSpans.length ? [...effectSpans, ...newSpans] : effectSpans;
        const effectIssue = dialogue.textEffects !== undefined && textEffectStackIssue(dialogue.textEffects)
            || dialogue.nameTextEffects !== undefined && textEffectStackIssue(dialogue.nameTextEffects)
            || stackMentions?.some(m => m.effects !== undefined && textEffectStackIssue(m.effects));
        const showNamebox = !!dialogue.characterName?.trim() && dialogue.characterName !== 'Narrator';
        const nameStyle: React.CSSProperties = {
            ...fontSettingsToStyle(project.ui.dialogueNameFont),
            ...(dialogue.characterColor && dialogue.characterColor !== '#FFFFFF' ? { color: dialogue.characterColor } : {})
        };

        const character = dialogue.characterId ? project.characters[dialogue.characterId] : null;
        const dialogueTextStyle: React.CSSProperties = {
            ...fontSettingsToStyle(project.ui.dialogueTextFont),
            ...(character?.fontFamily ? { fontFamily: cssFontFamily(character.fontFamily) } : {}),
            ...(character?.fontSize ? { fontSize: s(character.fontSize) } : {}),
            ...(character?.fontWeight ? { fontWeight: character.fontWeight } : {}),
            ...(character?.fontItalic ? { fontStyle: 'italic' } : {}),
        };
        return (
            <>
                {effectIssue && <div role="status" className="absolute top-2 left-2 z-50 rounded bg-amber-950 text-amber-100 px-3 py-2 text-sm">{t('ui:textEffects.invalid', 'Some text effects cannot be shown. Check this line’s effects.')}</div>}
                {showNamebox && (
                    <div className="absolute z-[21]"
                         style={{
                             left: `${plateX}%`,
                             top: `${plateY}%`,
                             width: `${nameWPct}%`,
                             height: `${nameHPct}%`,
                         }}>
                        <div style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: project.ui.dialogueNameFont?.align === 'center' ? 'center' : project.ui.dialogueNameFont?.align === 'right' ? 'flex-end' : 'flex-start',
                            ...nameboxBgStyle,
                            padding: `${s(nameboxPadding)} ${s(nameboxHPadding)}`,
                            ...(hasCustomDialogueImage || nameboxImageUrl ? {} : {
                                border: '1px solid rgba(148,163,184,0.35)',
                            }),
                            ...chromeEdgeOverride(project.ui.nameboxFrame, s, undefined, isPictureEdge(nameboxBgStyle)),
                        }}>
                            <span style={{...nameStyle, lineHeight: 1.3}}>
                                {dialogue.nameTextEffects !== undefined || dialogue.nameEffectSpans?.some(s=>s.group) ? <AnimatedDialogueText displayText={dialogue.characterName} fullText={dialogue.characterName} textEffects={dialogue.nameTextEffects} animationKey={dialogue.textEffectKey} effectSpans={dialogue.nameEffectSpans} effectPreference={canvasTextPreference} gradientStyle={extractTextGradientStyle(project.ui.dialogueNameFont) || undefined} /> : <GradientText style={extractTextGradientStyle(project.ui.dialogueNameFont)}>{dialogue.characterName}</GradientText>}
                            </span>
                        </div>
                    </div>
                )}
                {boxShape !== 'box' && (
                    <DialogueBubbleTail shape={boxShape} color={dialogueBgColor} px={s}
                        tail={bubbleTail({ x: boxX, y: boxY, w: boxW, h: boxH }, speakerX)} />
                )}
                <div className="absolute z-20"
                     onContextMenu={commandRadial && selectedCommandIndex !== null
                         ? (e) => { e.preventDefault(); commandRadial.openByIndex(selectedCommandIndex, e.clientX, e.clientY); }
                         : undefined}
                     style={{
                         left: `${boxX}%`,
                         top: `${boxY}%`,
                         width: `${boxW}%`,
                         height: `${boxH}%`,
                         ...(dialogueBorderImageUrl 
                             ? { ...buildImageBackgroundStyle(dialogueBorderImageUrl, dialogueSizeMode, dialogueSlice), padding: s(dialogueBorderPadding), borderRadius: boxRadius }
                             : {})
                     }}>
                    <div className="relative"
                         style={{
                             borderRadius: boxRadius,
                             overflow: 'hidden',
                             width: '100%',
                             height: '100%',
                             ...(hasCustomDialogueImage ? {} : {
                                 backgroundColor: dialogueBgColor,
                                 border: '1px solid rgba(148,163,184,0.25)',
                                 boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)',
                             }),
                             ...(dialogueBoxImageUrl 
                                 ? { 
                                     ...dialogueImageStyle,
                                     backgroundColor: dialogueBgColor,
                                     ...(dialogueSizeMode !== 'nine-slice' ? { padding: s(dialogueBoxPadding) } : {})
                                   } 
                                 : { padding: s(dialogueBoxPadding) }),
                             ...(boxShape === 'thought' ? { paddingLeft: `calc(${s(dialogueBoxPadding)} + 4%)`, paddingRight: `calc(${s(dialogueBoxPadding)} + 4%)` } : {}),
                             ...chromeEdgeOverride(project.ui.dialogueBoxFrame, s, undefined, !!dialogueBoxImageUrl && isPictureEdge(dialogueImageStyle)),
                         }}>
                        {!textSeparate && (
                        <div style={{
                            position: 'relative',
                            zIndex: 1,
                            padding: dialogueSizeMode === 'nine-slice' && dialogueBoxImageUrl ? s(dialogueBoxPadding) : undefined,
                            paddingTop: textPadTop ? s(textPadTop) : undefined,
                            paddingBottom: textPadBot ? s(textPadBot) : undefined,
                            paddingLeft: textPadLeft ? s(textPadLeft) : undefined,
                            paddingRight: textPadRight ? s(textPadRight) : undefined,
                        }}>
                            <p className="leading-relaxed" style={{...dialogueTextStyle, wordBreak: 'normal' as const, whiteSpace: 'pre-line' as const}}>
                                <AnimatedDialogueText
                                    displayText={interpolatedText}
                                    textEffect={(dialogue as any).textEffect}
                                    textEffects={dialogue.textEffects}
                                    fullText={interpolatedText}
                                    animationKey={dialogue.textEffectKey}
                                    effectPreference={canvasTextPreference}
                                    mentionSpans={stackMentions}
                                    glossaryMatches={stackGlossary}
                                    gradientStyle={extractTextGradientStyle(project.ui.dialogueTextFont) || undefined}
                                    effectSpans={renderedEffectSpans}
                                    sizeSpans={sizeSpans}
                                    fullLength={interpolatedText.length}
                                />
                            </p>
                        </div>
                        )}
                    </div>
                </div>
                {textSeparate && (
                    <div className="absolute z-[22]"
                         style={{
                             left: `${textX}%`,
                             top: `${textY}%`,
                             width: `${textW}%`,
                             height: `${textH}%`,
                             overflow: 'hidden',
                         }}>
                        <div style={{
                            position: 'relative',
                            zIndex: 1,
                            height: '100%',
                            paddingTop: textPadTop ? s(textPadTop) : undefined,
                            paddingBottom: textPadBot ? s(textPadBot) : undefined,
                            paddingLeft: textPadLeft ? s(textPadLeft) : undefined,
                            paddingRight: textPadRight ? s(textPadRight) : undefined,
                        }}>
                            <p className="leading-relaxed" style={{...dialogueTextStyle, wordBreak: 'normal' as const, whiteSpace: 'pre-line' as const}}>
                                <AnimatedDialogueText
                                    displayText={interpolatedText}
                                    textEffect={(dialogue as any).textEffect}
                                    textEffects={dialogue.textEffects}
                                    fullText={interpolatedText}
                                    animationKey={dialogue.textEffectKey}
                                    effectPreference={canvasTextPreference}
                                    mentionSpans={stackMentions}
                                    glossaryMatches={stackGlossary}
                                    gradientStyle={extractTextGradientStyle(project.ui.dialogueTextFont) || undefined}
                                    effectSpans={renderedEffectSpans}
                                    sizeSpans={sizeSpans}
                                    fullLength={interpolatedText.length}
                                />
                            </p>
                        </div>
                    </div>
                )}
            </>
        );
    };

    const renderChoiceMenu = (choices: NonNullable<StageState['choices']>) => {
        const stageSize = viewportSize;
        const layout = stageState.choiceLayout ?? (project.ui as any).choiceLayout;

        if (layout === 'free') {
            const scene = project.scenes[activeSceneId];
            const editCmd = (selectedCommandIndex != null && (scene?.commands[selectedCommandIndex] as any)?.type === CommandType.Choice && (scene?.commands[selectedCommandIndex] as any)?.id === stageState.choiceCommandId)
                ? (scene!.commands[selectedCommandIndex] as ChoiceCommand) : null;
            if (editCmd && stageSize.width > 0) {
                const updateOpt = (i: number, u: { x: number; y: number; width: number; height: number }) => {
                    if (selectedCommandIndex == null) return;
                    const newOptions = editCmd.options.map((o, idx) => idx === i ? { ...o, x: u.x, y: u.y, width: u.width, height: u.height } : o);
                    dispatch({ type: 'UPDATE_COMMAND', payload: { sceneId: activeSceneId, commandIndex: selectedCommandIndex, command: { ...editCmd, options: newOptions } } });
                };
                return (
                    <div className="absolute inset-0 z-30">
                        {editCmd.options.map((opt, i) => {
                            const g = (project.ui as any).choiceOptionRects?.[i];
                            const bx = opt.x ?? g?.x ?? (34 + i * 2), by = opt.y ?? g?.y ?? (40 + i * 12), bw = opt.width ?? g?.width ?? 25, bh = opt.height ?? g?.height ?? 9;
                            return (
                                <ResizableDraggable key={opt.id} x={bx} y={by} width={bw} height={bh} anchorX={0} anchorY={0}
                                    parentSize={stageSize} isSelected={true} onSelect={() => {}} onUpdate={u => updateOpt(i, u)}
                                    label={`Choice ${i + 1}`}>
                                    <SingleChoiceButton project={project} projectUI={project.ui} option={opt} variables={currentVariables} />
                                </ResizableDraggable>
                            );
                        })}
                    </div>
                );
            }
            return <ChoiceButtonsView project={project} projectUI={project.ui} options={choices} variables={currentVariables} layout="free" interactive={false} />;
        }

        return <ChoiceButtonsView project={project} projectUI={project.ui} options={choices} variables={currentVariables} layout={layout} interactive={false} />;
    };

    const renderLightMarkers = () => {
        const scene = project.scenes[activeSceneId];
        const cmd = (selectedCommandIndex != null && (scene?.commands[selectedCommandIndex] as any)?.type === CommandType.PlaceLights)
            ? (scene!.commands[selectedCommandIndex] as PlaceLightsCommand) : null;
        if (!cmd) return null;
        const lights = cmd.lights || [];
        if (lights.length === 0) return null;
        const patchLight = (i: number, patch: Partial<VNLight>) => {
            const newLights = lights.map((l, idx) => idx === i ? { ...l, ...patch } : l);
            dispatch({ type: 'UPDATE_COMMAND', payload: { sceneId: activeSceneId, commandIndex: selectedCommandIndex!, command: { ...cmd, lights: newLights } } });
        };
        const moveLight = (i: number, x: number, y: number) => patchLight(i, { x, y });
        const aspect = (project.gameResolution?.height || 1080) / (project.gameResolution?.width || 1920);
        return (
            <div className="absolute inset-0 z-40" style={{ pointerEvents: 'none' }}>
                {lights.map((l, i) => <LightMarker key={l.id} light={l} index={i} aspect={aspect} onMove={(x, y) => moveLight(i, x, y)} onPatch={patch => patchLight(i, patch)} />)}
            </div>
        );
    };

    const renderInputBox = (ti: NonNullable<StageState['textInput']>) => {
        const c = resolveInputChrome(project, project.ui);
        return (
            <div className="absolute z-30 flex flex-col items-center justify-center"
                 style={{
                     left: `${c.xPct}%`,
                     top: `${c.yPct}%`,
                     width: `${c.wPct}%`,
                     height: `${c.hPct}%`,
                 }}>
                <div className="relative" style={c.borderWrapperStyle}>
                    <div className="relative" style={c.boxStyle}>
                        <div style={c.innerStyle}>
                            <p className="mb-4" style={c.promptStyle}>
                                <GradientText style={extractTextGradientStyle(c.promptFont)}>{ti.prompt}</GradientText>
                            </p>
                            <div className="w-full px-3 py-2" style={c.fieldStyle}>
                                <span style={{ opacity: 0.4 }}>{ti.placeholder || t('inputPlaceholder')}</span>
                            </div>
                            <div className="mt-3 text-center">
                                <span className="inline-block px-4 py-1" style={c.submitBase}>
                                    <GradientText style={extractTextGradientStyle(c.submitFont)}>{c.submitLabel === 'Submit' ? t('submitButton') : c.submitLabel}</GradientText>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const renderQuickMenu = () => {
        if (qmPosition === 'hidden') return null;
        const qmCfgs = (project.ui.quickMenuButtons || {}) as Record<string, any>;
        const previewButtons: Array<{ key: string; label: string }> = [
            { key: 'skipBackward', label: quickMenuLabel(qmCfgs['skipBackward'], t('quickMenuBack')) },
            { key: 'log', label: quickMenuLabel(qmCfgs['log'], t('quickMenuLog')) },
            { key: 'autoAdvance', label: quickMenuLabel(qmCfgs['autoAdvance'], t('quickMenuAuto')) },
            { key: 'skipForward', label: quickMenuLabel(qmCfgs['skipForward'], t('quickMenuSkip')) },
        ];
        return (
            <div className="absolute z-25 flex items-center justify-center"
                 style={{
                     left: `${qmXPct}%`,
                     top: `${qmYPct}%`,
                     width: `${qmWPct}%`,
                     height: `${qmHPct}%`,
                     pointerEvents: 'none',
                 }}>
                <div className="flex items-center gap-1.5">
                    {previewButtons.map(b => (
                        <div key={b.key} style={resolveQuickMenuPill(project.ui, { cfg: qmCfgs[b.key] })}>
                            {b.label}
                        </div>
                    ))}
                </div>
            </div>
        );
    };
    
    const REFERENCE_WIDTH = 1280;
    const REFERENCE_HEIGHT = 720;
    
    const pxToPercentWidth = (px: number) => (px / REFERENCE_WIDTH) * 100;
    const pxToPercentHeight = (px: number) => (px / REFERENCE_HEIGHT) * 100;
    
    const scaleFontSize = (fontSize: number) => {
        const scale = stageSize.width / REFERENCE_WIDTH;
        return fontSize * scale;
    };

    const selectedCmd = selectedCommandIndex != null ? (project.scenes[activeSceneId]?.commands[selectedCommandIndex] as VNCommand | undefined) : undefined;
    const selectedCmdId = selectedCmd?.id ?? null;
    const isSelectedEl = (id: string | undefined | null): boolean =>
        !!id && !!selectedCmdId && (id === selectedCmdId || ceMeta[id]?.callCommandId === selectedCmdId);
    const liveRot = (kind: DragKind, id: string, rotation: number | undefined) =>
        (rotateDrag && rotateLive && rotateDrag.kind === kind && rotateDrag.overlayId === id) ? rotateLive.deg : rotation;
    const gripPlace = (bottomPct: number): 'below' | 'above' => (bottomPct > 88 ? 'above' : 'below');

    const dnc = project.dayNightCycle;
    const sceneDN = project.scenes[activeSceneId]?.dayNight;
    const dnPreviewActive = !!(dnc?.enabled && dnc.phases?.length && sceneDN?.mode !== 'off');
    const dnPreviewHour = sceneDN?.mode === 'fixed'
        ? (sceneDN.fixedHour ?? 12)
        : Number((dnc?.timeVariableId ? currentVariables[dnc.timeVariableId] ?? project.variables[dnc.timeVariableId]?.defaultValue : undefined) ?? 12);
    const dnGrade = dnPreviewActive ? computeGrade(dnPreviewHour, dnc!.phases) : null;
    const dnBg = dnGrade ? gradeToBackgroundStyle(dnGrade.background) : null;
    const dnCharFilter = dnGrade ? gradeToCharacterFilter(dnGrade.sprites) : '';
    const dnSpriteTint = dnGrade ? gradeToSpriteTint(dnGrade.sprites) : null;

    const cgBg = (stageState.screen as any)?.backgroundGrade;
    const cgBgActive = !!cgBg && !gradeIsIdentity(cgBg);
    const cgScene = (stageState.screen as any)?.sceneGrade;
    const cgSceneActive = !!cgScene && !gradeIsIdentity(cgScene);

    const canvasToggles = (compact: boolean) => {
        const cls = `flex items-center gap-1.5 ${compact ? 'px-2 py-1' : 'pl-2 pr-2.5 py-1.5'} rounded-lg text-xs font-medium`;
        return <>
            <button data-editor-canvas-button aria-pressed={snapEnabled} onClick={() => setSnapEnabled(s => !s)} className={cls} title={t('snapTip')}>
                <span>{t('snapToggle')}</span>
            </button>
            {hudInteractiveElements.length > 0 && (
                <button data-editor-canvas-button aria-pressed={showHudOverlays} onClick={toggleHudOverlays} className={cls}
                    title={t('hudOverlayTip', "Show the game HUD's clickable areas on this canvas. The HUD sits above the scene in-game — a scene hot spot underneath one won't receive clicks.")}>
                    <span>{t('hudOverlayToggle', 'HUD areas')}</span>
                </button>
            )}
            <button data-editor-canvas-button aria-pressed={showVariableState} onClick={() => setShowVariableState(s => !s)} className={cls} title={t('variableTrackerTip')}>
                <VariablesIcon className="w-4 h-4 flex-shrink-0" />
                <span>{t('variableTrackerToggle')}</span>
            </button>
            <button data-editor-canvas-button aria-pressed={showCommandIndicators} onClick={() => setShowCommandIndicators(s => !s)} className={cls} title={t('eventNotificationsTip')}>
                {showCommandIndicators ? <EyeIcon className="w-4 h-4 flex-shrink-0" /> : <EyeSlashIcon className="w-4 h-4 flex-shrink-0" />}
                <span>{t('eventNotificationsToggle')}</span>
            </button>
        </>;
    };

    const stageInner = (
            <div ref={containerRef} className="w-full h-full flex overflow-auto p-2">
                <div
                    ref={stageRef}
                    className="relative bg-[var(--bg-primary)]/50 rounded-md overflow-hidden"
                    data-vn-surface
                    style={{ isolation: 'isolate', margin: 'auto', flexShrink: 0, width: viewportSize.width, height: viewportSize.height, '--font-scale': viewportSize.width > 0 ? viewportSize.width / (project.gameResolution?.width || 1920) : 1, ...(cgSceneActive ? { filter: 'url(#vnfx-grade-scene-staging)' } : {}) } as React.CSSProperties}
                >
                    <LookAroundRoom key={roomSettings?.enabled ? activeSceneId : 'legacy'} settings={roomSettings} imageUrl={stageState.backgroundUrl} roomId={'scene:'+activeSceneId} editor worldRef={roomRef} onSize={setRoomSize} onSettingsChange={lookAround=>dispatch({type:'UPDATE_SCENE_CONFIG',payload:{sceneId:activeSceneId,updates:{lookAround}}})}>
                    {cgBgActive && <ColorGradeFilterDef id="vnfx-grade-bg-staging" grade={cgBg} />}
                    {cgSceneActive && <ColorGradeFilterDef id="vnfx-grade-scene-staging" grade={cgScene} />}
                    {activePick && activePick.sceneId === activeSceneId && (
                        <div
                            className="absolute inset-0 z-[99999] cursor-crosshair"
                            onClick={(e) => {
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
                                const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
                                const sc = project.scenes[activePick.sceneId];
                                const cmd = sc?.commands?.[activePick.commandIndex];
                                if (cmd) dispatch({ type: 'UPDATE_COMMAND', payload: { sceneId: activePick.sceneId, commandIndex: activePick.commandIndex, command: { ...cmd, [activePick.field]: { x, y } } } });
                                canvasPointPick.cancel();
                            }}
                        >
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[var(--accent-lavender)] text-white text-xs shadow-lg pointer-events-none whitespace-nowrap">
                                {activePick.label || 'Click to set point'} — Esc to cancel
                            </div>
                        </div>
                    )}
                    {stageState.backgroundUrl && (stageState.backgroundIsVideo
                        ? <TrimmedVideo key={`stage-bg-${videoReloadNonce}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={stageState.backgroundUrl} autoPlay loop={stageState.backgroundLoop} muted trimStart={stageState.backgroundTrimStart} trimEnd={stageState.backgroundTrimEnd} playsInline className="absolute inset-0 w-full h-full object-cover" style={{ zIndex: STAGING_BACKGROUND_LAYER, ...((dnBg || cgBgActive) ? { filter: `${dnBg?.filter ? dnBg.filter + ' ' : ''}${cgBgActive ? 'url(#vnfx-grade-bg-staging)' : ''}`.trim() } : {}) }} />
                        : <img src={stageState.backgroundUrl} alt="background" className="absolute inset-0 w-full h-full object-cover" style={{ zIndex: STAGING_BACKGROUND_LAYER, ...((dnBg || cgBgActive) ? { filter: `${dnBg?.filter ? dnBg.filter + ' ' : ''}${cgBgActive ? 'url(#vnfx-grade-bg-staging)' : ''}`.trim() } : {}) }} />
                    )}
                    {dnBg && dnBg.overlayColor !== 'transparent' && (
                        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 3, backgroundColor: dnBg.overlayColor }} />
                    )}

                    {(stageState.backgroundStack || []).map(plane => {
                        if (!plane.url && !plane.color) return null;
                        return (
                            <div key={plane.commandId} className="absolute inset-0 overflow-hidden" style={{ zIndex: plane.layer ?? STAGING_BACKGROUND_LAYER, backgroundColor: plane.color }}>
                                {plane.url && (plane.isVideo
                                    ? <TrimmedVideo key={`stage-bgplane-${plane.commandId}-${videoReloadNonce}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={plane.url} autoPlay loop={plane.loop} muted trimStart={plane.trimStart} trimEnd={plane.trimEnd} playsInline className="absolute inset-0 w-full h-full object-cover" style={plane.parallaxDepth && !roomSettings?.enabled ? { transform: 'scale(1.15)', transformOrigin: 'center' } : undefined} />
                                    : <img src={plane.url} alt={t('hc.backgroundLayer', 'background layer')} className="absolute inset-0 w-full h-full object-cover" style={plane.parallaxDepth && !roomSettings?.enabled ? { transform: 'scale(1.15)', transformOrigin: 'center' } : undefined} />
                                )}
                            </div>
                        );
                    })}

                {(stageState.movies || []).map(movie=><React.Fragment key={movie.sourceCommandId}>
                {movie && movie.videoUrl && (
                    movie.displayMode === 'fullscreen' ? (
                        <TrimmedVideo
                            key={`stage-movie-fs-${videoReloadNonce}`}
                            ref={(el) => { if (el) el.play().catch(() => {}); }}
                            src={movie.videoUrl}
                            autoPlay
                            muted
                            loop={movie.loop}
                            trimStart={movie.trimStart}
                            trimEnd={movie.trimEnd}
                            playsInline
                            className="absolute pointer-events-none"
                            style={{
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: (movie.displayMode === 'fullscreen' ? 'contain' : movie.objectFit || 'cover') as React.CSSProperties['objectFit'],
                                opacity: movie.opacity,
                                zIndex: movie.layer === undefined ? 2 : sceneOverlayZ(movie.layer),
                            }}
                        />
                    ) : movie.objectFit === 'custom' ? (() => {
                        const m = movie!;
                        const cmdId = m.sourceCommandId || '';
                        const isDragging = overlayDrag?.kind === 'movie' && overlayDrag.overlayId === cmdId;
                        const isResizing = overlayResize?.kind === 'movie' && overlayResize.overlayId === cmdId;
                        const dispX = isDragging && overlayDragOffset ? overlayDragOffset.x : (isResizing && overlayResizeSize?.x != null ? overlayResizeSize.x : m.x);
                        const dispY = isDragging && overlayDragOffset ? overlayDragOffset.y : (isResizing && overlayResizeSize?.y != null ? overlayResizeSize.y : m.y);
                        const dispW = isResizing && overlayResizeSize ? overlayResizeSize.width : m.width;
                        const dispH = isResizing && overlayResizeSize ? overlayResizeSize.height : m.height;
                        const movieSelected = !!cmdId && isSelectedEl(cmdId);
                        return (<>
                            <div
                                style={{
                                    position: 'absolute',
                                    left: `${dispX}%`, top: `${dispY}%`,
                                    width: `${dispW}%`, height: `${dispH}%`,
                                    opacity: m.opacity,
                                    zIndex: (isDragging || isResizing) ? 100000 : (movie.layer === undefined ? 2 : sceneOverlayZ(movie.layer)),
                                    cursor: isResizing ? 'nwse-resize' : (isDragging ? 'grabbing' : 'grab'),
                                }}
                                data-vn-id={cmdId}
                                onMouseDown={cmdId ? (e) => handleOverlayMouseDown(e, 'movie', cmdId, m.x, m.y) : undefined}
                                onContextMenu={commandRadial && cmdId ? (e) => { e.preventDefault(); commandRadial.openById(cmdId, e.clientX, e.clientY); } : undefined}
                            >
                                <TrimmedVideo key={`stage-movie-custom-${videoReloadNonce}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={m.videoUrl} autoPlay muted loop={movie.loop} trimStart={m.trimStart} trimEnd={m.trimEnd} playsInline
                                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', pointerEvents: 'none' }} />
                                {movieSelected && <SelectionFrame radius={0} />}
                                {movieSelected && <ResizeHandles title={t('dragToResize')}
                                    onStart={(e, c) => startCornerResize(e, 'movie', cmdId, c, { x: m.x, y: m.y, ax: 0, ay: 0, size: { width: m.width, height: m.height } })} />}
                            </div>
                            {isResizing && overlayResizeSize && <ResizeReadout kind="movie" size={overlayResizeSize} x={dispX} y={dispY} ax={0} ay={0} />}
                        </>);
                    })() : (
                        <TrimmedVideo
                            key={`stage-movie-nc-${videoReloadNonce}`}
                            ref={(el) => { if (el) el.play().catch(() => {}); }}
                            src={movie.videoUrl}
                            autoPlay
                            muted
                            loop={movie.loop}
                            trimStart={movie.trimStart}
                            trimEnd={movie.trimEnd}
                            playsInline
                            className="absolute pointer-events-none"
                            style={{
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: (movie.objectFit || 'cover') as React.CSSProperties['objectFit'],
                                opacity: movie.opacity,
                                zIndex: movie.layer === undefined ? 2 : sceneOverlayZ(movie.layer),
                            }}
                        />
                    )
                )}
                {movie && !movie.videoUrl && (
                    <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center text-white bg-black/60">
                        <FilmIcon className="w-12 h-12 opacity-50" />
                        <p className="text-sm opacity-70 mt-2">{t('videoLabel', { name: movie.videoName })}</p>
                    </div>
                )}
</React.Fragment>)}
                {(() => {
                    const allChars = Object.values(stageState.characters) as StageCharacterState[];
                    const arranged = project.autoArrangeCharacters
                        ? computeArrangedPositions(allChars.map(c => ({ id: c.charId, position: c.position })))
                        : null;
                    return allChars.map((char) => {
                    const arrangedX = arranged?.get(char.charId);
                    let posStyle = arrangedX !== undefined
                        ? { top: '10%', left: `${arrangedX}%`, transform: 'translate(-50%, 0)' }
                        : getPositionStyle(char.position);
                    const isCustomPosition = typeof char.position === 'object';
                    const isDragging = overlayDrag?.kind === 'character' && overlayDrag.overlayId === char.charId;
                    const isResizingChar = overlayResize?.kind === 'character' && overlayResize.overlayId === char.charId;
                    let transformStr = posStyle.transform || '';
                    const liveScale = (isResizingChar && overlayResizeSize) ? overlayResizeSize.width : (char.scale ?? 1);
                    const charRotation = liveRot('character', char.charId, char.rotation);
                    if (charRotation) {
                        transformStr = `${transformStr} rotate(${charRotation}deg)`.trim();
                    }
                    if (liveScale !== 1 || char.inverted || char.flipY) {
                        const scaleX = (char.inverted ? -1 : 1) * liveScale;
                        const scaleY = (char.flipY ? -1 : 1) * liveScale;
                        transformStr = `${transformStr} scale(${scaleX}, ${scaleY})`.trim();
                    }
                    if (isDragging && overlayDragOffset && overlayDrag) {
                        const dxPx = (overlayDragOffset.x - overlayDrag.startPosX) / 100 * (stageSize.width || 1);
                        const dyPx = (overlayDragOffset.y - overlayDrag.startPosY) / 100 * (stageSize.height || 1);
                        transformStr = `translate(${dxPx}px, ${dyPx}px) ${transformStr}`.trim();
                    }
                    transformStr = `${transformStr} translateZ(0)`.trim();
                    const finalStyle = isCustomPosition
                        ? { ...posStyle, height: '90%', transform: transformStr, transformOrigin: 'center bottom' }
                        : { ...posStyle, height: '90%', bottom: '0', top: 'auto', transform: transformStr, transformOrigin: 'center bottom' };
                    const ce = char.sourceCommandId ? ceMeta[char.sourceCommandId] : undefined;
                    let stageClips: Array<ClipGroup[] | null> | null = null;
                    const clipChar = project.characters?.[char.charId];
                    if (clipChar && hasClipping(clipChar) && (char as any).layerSelections) {
                        const c = buildStagingComposite(clipChar, (char as any).layerSelections, (char as any).poseId);
                        if (c.imageUrls.length === char.imageUrls.length && c.imageUrls.every((u, i) => u === char.imageUrls[i])) {
                            stageClips = clipGroupsForStack(clipChar, c.imageUrls.map((url, i) => ({ layerId: c.imageLayerIds[i], url, box: c.imageBoxes?.[i] ?? null })));
                        }
                    }
                    return (
                        <div
                            key={char.charId}
                            data-vn-id={char.charId}
                            className="absolute w-auto aspect-[3/4]"
                            style={{
                                ...finalStyle,
                                zIndex: isDragging ? 100000 : sceneCharacterZ(char.layer),
                                cursor: char.sourceCommandId ? (isDragging ? 'grabbing' : 'grab') : undefined,
                                ...(dnSpriteTint ? { isolation: 'isolate' as const } : {}),
                                ...(ce ? CE_OUTLINE_STYLE : {}),
                            }}
                            title={ce ? t('fromCommonEvent', 'From event: {{name}} — edits change every scene that calls it. Double-click to open.', { name: ce.eventName }) : undefined}
                            onMouseDown={char.sourceCommandId ? (e) => handleCharMouseDown(e, char) : undefined}
                            onDoubleClick={(ce && onOpenCommonEvent) ? (e) => { e.stopPropagation(); onOpenCommonEvent(ce.eventId, ce.ceIndex); } : undefined}
                            onContextMenu={(commandRadial && char.sourceCommandId) ? (e) => { e.preventDefault(); commandRadial.openById(char.sourceCommandId!, e.clientX, e.clientY); } : undefined}
                        >
                            {(() => {
                                const cgChar = (char as any).grade;
                                const cgCharActive = !!cgChar && !gradeIsIdentity(cgChar);
                                const charFilter = `${cgCharActive ? `url(#vnfx-grade-char-${char.charId}-staging) ` : ''}${dnCharFilter}`.trim() || undefined;
                                const gs = shadowOf(project.characters[char.charId]?.groundShadow);
                                return <>
                                    {cgCharActive && <ColorGradeFilterDef id={`vnfx-grade-char-${char.charId}-staging`} grade={cgChar} />}
                                    {gs && <CharacterGroundShadow shadow={gs} urls={char.imageUrls} layerStyle={i => ({ zIndex: i, ...layerBoxStyle((char as any).imageBoxes?.[i]) })} scale={0.3} />}
                                    {char.imageUrls.map((url, index) => <ClipMask key={index} groups={stageClips?.[index]} zIndex={index}><img key={index} src={url} alt="" className="absolute inset-0 w-full h-full object-contain" style={{ zIndex: index, filter: charFilter, ...layerBoxStyle((char as any).imageBoxes?.[index]) }} /></ClipMask>)}
                                </>;
                            })()}
                            {dnSpriteTint && char.imageUrls.map((url, index) => (
                                <ClipMask key={`dn-tint-${index}`} groups={stageClips?.[index]} zIndex={index}>
                                <div key={`dn-tint-${index}`} aria-hidden className="absolute inset-0" style={{
                                    zIndex: index, backgroundColor: dnSpriteTint.color, opacity: dnSpriteTint.opacity, mixBlendMode: 'multiply', pointerEvents: 'none',
                                    WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")`,
                                    WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center',
                                    ...layerBoxStyle((char as any).imageBoxes?.[index]),
                                }} />
                                </ClipMask>
                            ))}
                            {char.sourceCommandId && (() => {
                                const cb = char.contentBox || { left: 0, top: 0, right: 0, bottom: 0 };
                                return ([
                                    { c: 'tl', x: cb.left, y: cb.top, cursor: 'nwse-resize' },
                                    { c: 'tr', x: 1 - cb.right, y: cb.top, cursor: 'nesw-resize' },
                                    { c: 'bl', x: cb.left, y: 1 - cb.bottom, cursor: 'nesw-resize' },
                                    { c: 'br', x: 1 - cb.right, y: 1 - cb.bottom, cursor: 'nwse-resize' },
                                ].map(h => (
                                    <div
                                        key={h.c}
                                        onMouseDown={e => handleOverlayResizeMouseDown(e, 'character', char.charId, char.scale ?? 1, char.scale ?? 1, char.sourceCommandId, h.c)}
                                        title={t('dragToResizeScale')}
                                        style={{
                                            position: 'absolute', left: `${h.x * 100}%`, top: `${h.y * 100}%`,
                                            transform: 'translate(-50%, -50%)', width: 14, height: 14,
                                            borderRadius: 3, background: '#0ea5e9', border: '2px solid #fff',
                                            boxShadow: '0 0 3px rgba(0,0,0,0.6)', zIndex: 60, cursor: h.cursor,
                                        }}
                                    />
                                )));
                            })()}
                            {isDragging && overlayDragOffset && (
                                <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none z-50">
                                    {overlayDragOffset.x}%, {overlayDragOffset.y}%
                                </div>
                            )}
                            {isResizingChar && overlayResizeSize && (
                                <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none z-50">
                                    {overlayResizeSize.width.toFixed(2)}×
                                </div>
                            )}
                            {ce && <CeBadge name={ce.eventName} />}
                            {char.sourceCommandId && isSelectedEl(char.sourceCommandId) && !isDragging && (
                                <RotateHandle title={t('dragToRotate')} place="inside" pivotY={1} box={char.contentBox}
                                    onStart={e => startRotate(e, 'character', char.charId, char.rotation, char.sourceCommandId)} />
                            )}
                            {char.sourceCommandId && isSelectedEl(char.sourceCommandId) && (
                                <ContentBoxEditor
                                    box={char.contentBox}
                                    onChange={b => commitContentBox(char.sourceCommandId!, b)}
                                    onTrim={(aspect) => trimContentBox(char.sourceCommandId!, char.imageUrls[char.imageUrls.length - 1] || char.imageUrls[0], aspect)}
                                    onReset={() => commitContentBox(char.sourceCommandId!, undefined)}
                                />
                            )}
                        </div>
                    );
                });
                })()}
                {stageState.textOverlays.map(o => {
                     const overlayText = project ? interpolateVariables(o.text, currentVariables, project) : o.text;
                     const isDragging = overlayDrag?.kind === 'text' && overlayDrag.overlayId === o.id;
                     const isResizing = overlayResize?.kind === 'text' && overlayResize.overlayId === o.id;
                     const displayX = isDragging && overlayDragOffset ? overlayDragOffset.x : (isResizing && overlayResizeSize?.x != null ? overlayResizeSize.x : o.x);
                     const displayY = isDragging && overlayDragOffset ? overlayDragOffset.y : (isResizing && overlayResizeSize?.y != null ? overlayResizeSize.y : o.y);
                     const textStyle: React.CSSProperties = {
                        position: 'absolute',
                        left: `${displayX}%`,
                        top: `${displayY}%`,
                        width: isResizing && overlayResizeSize ? `${overlayResizeSize.width}%` : (o.width ? `${pxToPercentWidth(o.width)}%` : 'auto'),
                        height: isResizing && overlayResizeSize ? `${overlayResizeSize.height}%` : (o.height ? `${pxToPercentHeight(o.height)}%` : 'auto'),
                        transform: `translate(-50%, -50%) ${buildOrientationTransform({ rotation: liveRot('text', o.id, o.rotation), flipX: o.flipX, flipY: o.flipY })}`.trim(),
                        ...fontSettingsToStyle({ family: o.fontFamily, size: o.fontSize, color: o.color, weight: o.fontWeight || 'normal', italic: o.fontStyle === 'italic' }),
                        fontSize: `${scaleFontSize(o.fontSize)}px`,
                        textAlign: o.textAlign,
                        letterSpacing: o.letterSpacing ? `${o.letterSpacing}px` : undefined,
                        whiteSpace: o.width ? 'pre-wrap' : 'pre',
                        cursor: isDragging ? 'grabbing' : 'grab',
                        zIndex: isDragging ? 100000 : sceneOverlayZ(o.layer),
                     };
                     const { containerStyle: effectsContainerStyle, gradientSpanStyle } = buildTextEffectStyles({
                         textShadow: o.textShadow,
                         textGradient: o.textGradient,
                         textBorder: o.textBorder,
                     });
                     Object.assign(textStyle, effectsContainerStyle);
                     const ce = ceMeta[o.id];
                     if (ce) Object.assign(textStyle, CE_OUTLINE_STYLE);
                     const scrolls = o.scroll && o.scroll.mode !== 'clip';
                     if (scrolls) { textStyle.overflow = 'hidden'; textStyle.whiteSpace = 'pre-wrap'; }
                     return (
                         <React.Fragment key={o.id}>
                             <div data-vn-id={o.id} style={textStyle} onMouseDown={e => handleOverlayMouseDown(e, 'text', o.id, o.x, o.y)}
                                 title={ce ? t('fromCommonEvent', 'From event: {{name}} — edits change every scene that calls it. Double-click to open.', { name: ce.eventName }) : undefined}
                                 onDoubleClick={(ce && onOpenCommonEvent) ? (e) => { e.stopPropagation(); onOpenCommonEvent(ce.eventId, ce.ceIndex); } : undefined}
                                 onContextMenu={commandRadial ? (e) => { e.preventDefault(); commandRadial.openById(o.id, e.clientX, e.clientY); } : undefined}>
                                 {gradientSpanStyle ? <GradientText style={gradientSpanStyle}>{overlayText}</GradientText> : <span>{overlayText}</span>}
                                 {scrolls && (
                                     <span className="absolute -top-4 right-0 text-[9px] px-1 rounded bg-black/70 text-sky-300 whitespace-nowrap pointer-events-none">
                                         {o.scroll!.mode === 'crawl' ? t('canvas.crawlBadge', '↑ scrolls by itself') : t('canvas.scrollBadge', '↕ player scrolls')}
                                     </span>
                                 )}
                                 {ce && <CeBadge name={ce.eventName} />}
                                 {isSelectedEl(o.id) && <SelectionFrame />}
                                 {isSelectedEl(o.id) && <ResizeHandles title={t('dragToResize')} mirrored={!!o.flipX !== !!o.flipY}
                                     onStart={(e, c) => startCornerResize(e, 'text', o.id, c, { x: o.x, y: o.y, rotation: o.rotation, scaleX: o.flipX ? -1 : 1, scaleY: o.flipY ? -1 : 1,
                                         size: o.width && o.height ? { width: pxToPercentWidth(o.width), height: pxToPercentHeight(o.height) } : undefined })} />}
                                 {isSelectedEl(o.id) && !isDragging && <RotateHandle title={t('dragToRotate')}
                                     place={gripPlace(displayY + (o.height ? pxToPercentHeight(o.height) / 2 : 3))}
                                     onStart={e => startRotate(e, 'text', o.id, o.rotation)} />}
                             </div>
                             {isResizing && overlayResizeSize && <ResizeReadout kind="text" size={overlayResizeSize} x={displayX} y={displayY} ax={0.5} ay={0.5} />}
                             {isDragging && overlayDragOffset && (
                                 <div className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
                                      style={{ left: `${overlayDragOffset.x}%`, top: `${overlayDragOffset.y}%`, transform: 'translate(-50%, -120%)', zIndex: 999 }}>
                                     {overlayDragOffset.x}%, {overlayDragOffset.y}%
                                 </div>
                             )}
                         </React.Fragment>
                     );
                })}
                 {stageState.imageOverlays.map(o => {
                     const isDragging = overlayDrag?.kind === 'image' && overlayDrag.overlayId === o.id;
                     const isResizing = overlayResize?.kind === 'image' && overlayResize.overlayId === o.id;
                     const displayX = isDragging && overlayDragOffset ? overlayDragOffset.x : (isResizing && overlayResizeSize?.x != null ? overlayResizeSize.x : o.x);
                     const displayY = isDragging && overlayDragOffset ? overlayDragOffset.y : (isResizing && overlayResizeSize?.y != null ? overlayResizeSize.y : o.y);
                     const ce = ceMeta[o.id];
                     return (
                         <React.Fragment key={o.id}>
                             <div
                                 style={{
                                     position: 'absolute',
                                     left: `${displayX}%`,
                                     top: `${displayY}%`,
                                     ...(ce ? CE_OUTLINE_STYLE : {}),
                                     ...(isResizing && overlayResizeSize
                                         ? (o.fitToContent
                                             ? { width: 'auto', height: 'auto', maxWidth: `${overlayResizeSize.width}%`, maxHeight: `${overlayResizeSize.height}%` }
                                             : { width: `${overlayResizeSize.width}%`, height: `${overlayResizeSize.height}%` })
                                         : o.fitToContent
                                             ? { width: 'auto', height: 'auto', maxWidth: `${pxToPercentWidth(o.width)}%`, maxHeight: `${pxToPercentHeight(o.height)}%` }
                                             : { width: `${pxToPercentWidth(o.width)}%`, height: `${pxToPercentHeight(o.height)}%` }),
                                     transform: `translate(-50%, -50%) rotate(${liveRot('image', o.id, o.rotation)}deg) scale(${o.scaleX * (o.flipX ? -1 : 1)}, ${o.scaleY * (o.flipY ? -1 : 1)})`,
                                     opacity: o.opacity,
                                     cursor: isDragging ? 'grabbing' : 'grab',
                                     zIndex: isDragging ? 100000 : sceneOverlayZ(o.layer),
                                 }}
                                 data-vn-id={o.id}
                                 title={ce ? t('fromCommonEvent', 'From event: {{name}} — edits change every scene that calls it. Double-click to open.', { name: ce.eventName }) : undefined}
                                 onMouseDown={e => handleOverlayMouseDown(e, 'image', o.id, o.x, o.y, o.contentBox)}
                                 onDoubleClick={(ce && onOpenCommonEvent) ? (e) => { e.stopPropagation(); onOpenCommonEvent(ce.eventId, ce.ceIndex); } : undefined}
                                 onContextMenu={commandRadial ? (e) => { e.preventDefault(); commandRadial.openById(o.id, e.clientX, e.clientY); } : undefined}
                             >
                                 {o.fitToContent
                                     ? <img src={o.imageUrl} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }} />
                                     : <img src={o.imageUrl} alt="" className="w-full h-full object-contain" />}
                                 {ce && <CeBadge name={ce.eventName} />}
                                 {isSelectedEl(o.id) && <SelectionFrame box={o.contentBox} />}
                                 {isSelectedEl(o.id) && <ResizeHandles title={t('dragToResize')} box={o.contentBox} mirrored={(o.scaleX * (o.flipX ? -1 : 1) < 0) !== (o.scaleY * (o.flipY ? -1 : 1) < 0)}
                                     onStart={(e, c) => startCornerResize(e, 'image', o.id, c, { x: o.x, y: o.y, box: o.contentBox, rotation: o.rotation,
                                         scaleX: (o.scaleX || 1) * (o.flipX ? -1 : 1), scaleY: (o.scaleY || 1) * (o.flipY ? -1 : 1), keepRatio: !!o.fitToContent,
                                         size: !o.fitToContent && o.width && o.height ? { width: pxToPercentWidth(o.width), height: pxToPercentHeight(o.height) } : undefined })} />}
                                 {isSelectedEl(o.id) && !isDragging && <RotateHandle title={t('dragToRotate')} box={o.contentBox}
                                     place={gripPlace(displayY + (pxToPercentHeight(o.height || 0) * Math.abs(o.scaleY || 1)) / 2)}
                                     onStart={e => startRotate(e, 'image', o.id, o.rotation)} />}
                                 {isSelectedEl(o.id) && !isResizing && (
                                     <ContentBoxEditor
                                         box={o.contentBox}
                                         onChange={b => commitContentBox(o.id, b)}
                                         onTrim={(aspect) => trimContentBox(o.id, o.imageUrl, aspect)}
                                         onReset={() => commitContentBox(o.id, undefined)}
                                     />
                                 )}
                             </div>
                             {isResizing && overlayResizeSize && <ResizeReadout kind="image" size={overlayResizeSize} x={displayX} y={displayY} ax={0.5} ay={0.5} />}
                             {isDragging && overlayDragOffset && (
                                 <div className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
                                      style={{ left: `${overlayDragOffset.x}%`, top: `${overlayDragOffset.y}%`, transform: 'translate(-50%, -120%)', zIndex: 999 }}>
                                     {overlayDragOffset.x}%, {overlayDragOffset.y}%
                                 </div>
                             )}
                         </React.Fragment>
                     );
                 })}
                {stageState.buttonOverlays.map(btn => {
                    const scaledBorderRadius = btn.borderRadius * (stageSize.width / REFERENCE_WIDTH);
                    const scaledButtonFontSize = scaleFontSize(btn.fontSize);
                    const isDragging = overlayDrag?.kind === 'button' && overlayDrag.overlayId === btn.id;
                    const isResizing = overlayResize?.kind === 'button' && overlayResize.overlayId === btn.id;
                    const displayX = isDragging && overlayDragOffset ? overlayDragOffset.x : (isResizing && overlayResizeSize?.x != null ? overlayResizeSize.x : btn.x);
                    const displayY = isDragging && overlayDragOffset ? overlayDragOffset.y : (isResizing && overlayResizeSize?.y != null ? overlayResizeSize.y : btn.y);
                    const btnAutoHeight = !!btn.imageUrl && btn.imageSizing !== 'box';
                    const displayW = isResizing && overlayResizeSize ? overlayResizeSize.width : btn.width;
                    const displayH = isResizing && overlayResizeSize ? overlayResizeSize.height : btn.height;
                    const ce = ceMeta[btn.id];

                    return (
                        <React.Fragment key={btn.id}>
                            <div
                                style={{
                                    position: 'absolute',
                                    left: `${displayX}%`,
                                    top: `${displayY}%`,
                                    width: `${displayW}%`,
                                    height: btn.imageUrl && btn.imageSizing !== 'box' ? 'auto' : `${displayH}%`,
                                    transform: `translate(-${(btn.anchorX ?? 0.5) * 100}%, -${(btn.anchorY ?? 0.5) * 100}%) ${buildOrientationTransform({ rotation: liveRot('button', btn.id, btn.rotation), flipX: btn.flipX, flipY: btn.flipY })}`.trim(),
                                    opacity: btn.opacity ?? 1,
                                    cursor: isResizing ? 'nwse-resize' : (isDragging ? 'grabbing' : 'grab'),
                                    zIndex: (isDragging || isResizing) ? 100000 : sceneOverlayZ(btn.layer),
                                    ...(ce ? CE_OUTLINE_STYLE : {}),
                                }}
                                data-vn-id={btn.id}
                                title={ce ? t('fromCommonEvent', 'From event: {{name}} — edits change every scene that calls it. Double-click to open.', { name: ce.eventName }) : undefined}
                                onMouseDown={e => handleOverlayMouseDown(e, 'button', btn.id, btn.x, btn.y, btn.contentBox)}
                                onDoubleClick={(ce && onOpenCommonEvent) ? (e) => { e.stopPropagation(); onOpenCommonEvent(ce.eventId, ce.ceIndex); } : undefined}
                                onContextMenu={commandRadial ? (e) => { e.preventDefault(); commandRadial.openById(btn.id, e.clientX, e.clientY); } : undefined}
                            >
                                {isSelectedEl(btn.id) && <SelectionFrame box={btn.contentBox} />}
                                {isSelectedEl(btn.id) && <ResizeHandles title={t('dragToResize')} box={btn.contentBox} mirrored={!!btn.flipX !== !!btn.flipY}
                                    onStart={(e, c) => startCornerResize(e, 'button', btn.id, c, {
                                        x: btn.x, y: btn.y, ax: btn.anchorX ?? 0.5, ay: btn.anchorY ?? 0.5, box: btn.contentBox,
                                        rotation: btn.rotation, scaleX: btn.flipX ? -1 : 1, scaleY: btn.flipY ? -1 : 1,
                                        size: btnAutoHeight ? undefined : { width: btn.width, height: btn.height }, keepRatio: btnAutoHeight,
                                    })} />}
                                {isSelectedEl(btn.id) && !isDragging && <RotateHandle title={t('dragToRotate')} box={btn.contentBox}
                                    place={gripPlace(displayY + (1 - (btn.anchorY ?? 0.5)) * displayH)}
                                    onStart={e => startRotate(e, 'button', btn.id, btn.rotation)} />}
                                {btn.imageUrl ? (
                                    <div className="relative" style={{ width: '100%', height: btn.imageSizing === 'box' ? '100%' : 'auto' }}>
                                        <img src={btn.imageUrl} alt="" style={{ display: 'block', width: '100%', height: btn.imageSizing === 'box' ? '100%' : 'auto', objectFit: 'contain', borderRadius: `${scaledBorderRadius}px` }} />
                                        <div className={`absolute inset-0 flex items-center ${ { left: 'justify-start', center: 'justify-center', right: 'justify-end' }[btn.textAlign] }`} style={{
                                            color: btn.textColor,
                                            fontSize: `${scaledButtonFontSize}px`,
                                            fontWeight: btn.fontWeight,
                                            paddingLeft: `${btn.paddingX}%`,
                                            paddingRight: `${btn.paddingX}%`,
                                            boxSizing: 'border-box',
                                            textAlign: btn.textAlign,
                                        }}>
                                            {btn.text}
                                        </div>
                                    </div>
                                ) : (
                                    <div className={`w-full h-full flex items-center ${ { left: 'justify-start', center: 'justify-center', right: 'justify-end' }[btn.textAlign] }`} style={{
                                        backgroundColor: btn.backgroundColor,
                                        color: btn.textColor,
                                        fontSize: `${scaledButtonFontSize}px`,
                                        fontWeight: btn.fontWeight,
                                        borderRadius: `${scaledBorderRadius}px`,
                                        paddingLeft: `${btn.paddingX}%`,
                                        paddingRight: `${btn.paddingX}%`,
                                        boxSizing: 'border-box',
                                        textAlign: btn.textAlign,
                                    }}>
                                        {btn.text}
                                    </div>
                                )}
                                {ce && <CeBadge name={ce.eventName} />}
                                {isSelectedEl(btn.id) && !isResizing && (
                                    <ContentBoxEditor
                                        box={btn.contentBox}
                                        onChange={b => commitContentBox(btn.id, b)}
                                        onTrim={btn.imageUrl ? (aspect) => trimContentBox(btn.id, btn.imageUrl, aspect) : undefined}
                                        onReset={() => commitContentBox(btn.id, undefined)}
                                    />
                                )}
                            </div>
                            {isDragging && overlayDragOffset && (
                                <div className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
                                     style={{ left: `${overlayDragOffset.x}%`, top: `${overlayDragOffset.y}%`, transform: 'translate(-50%, -120%)', zIndex: 999 }}>
                                    {overlayDragOffset.x}%, {overlayDragOffset.y}%
                                </div>
                            )}
                            {isResizing && overlayResizeSize && <ResizeReadout kind="button" size={overlayResizeSize} x={displayX} y={displayY} ax={btn.anchorX ?? 0.5} ay={btn.anchorY ?? 0.5} />}
                        </React.Fragment>
                    );
                })}

                {stageState.hotSpotOverlays.map(hs => {
                    const isDragging = overlayDrag?.kind === 'hotspot' && overlayDrag.overlayId === hs.id;
                    const isResizing = overlayResize?.kind === 'hotspot' && overlayResize.overlayId === hs.id;
                    const displayX = isDragging && overlayDragOffset ? overlayDragOffset.x : (isResizing && overlayResizeSize?.x != null ? overlayResizeSize.x : hs.x);
                    const displayY = isDragging && overlayDragOffset ? overlayDragOffset.y : (isResizing && overlayResizeSize?.y != null ? overlayResizeSize.y : hs.y);
                    const displayW = isResizing && overlayResizeSize ? overlayResizeSize.width : hs.width;
                    const displayH = isResizing && overlayResizeSize ? overlayResizeSize.height : hs.height;
                    const outline = hs.highlightColor || 'rgba(99,102,241,0.9)';
                    const ce = ceMeta[hs.id];
                    const isPoly = hs.shape === 'poly' && (hs.points?.length ?? 0) >= 6;
                    return (
                        <React.Fragment key={hs.id}>
                            <div
                                style={{
                                    position: 'absolute',
                                    left: `${displayX}%`, top: `${displayY}%`,
                                    width: `${displayW}%`, height: `${displayH}%`,
                                    borderRadius: !isPoly && hs.shape === 'circle' ? '50%' : (isPoly ? undefined : 6),
                                    transform: buildOrientationTransform({ ...hs, rotation: liveRot('hotspot', hs.id, hs.rotation) }) || undefined,
                                    border: isPoly ? 'none' : `2px dashed ${outline}`,
                                    background: isPoly ? 'transparent' : (hs.visible ? (hs.highlightColor || 'rgba(99,102,241,0.25)') : 'rgba(99,102,241,0.08)'),
                                    cursor: isDragging ? 'grabbing' : 'grab',
                                    zIndex: isDragging ? 50 : 9,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    ...(ce ? CE_OUTLINE_STYLE : {}),
                                }}
                                data-vn-id={hs.id}
                                onMouseDown={e => handleOverlayMouseDown(e, 'hotspot', hs.id, hs.x, hs.y)}
                                onDoubleClick={(ce && onOpenCommonEvent) ? (e) => { e.stopPropagation(); onOpenCommonEvent(ce.eventId, ce.ceIndex); } : undefined}
                                title={ce ? t('fromCommonEvent', 'From event: {{name}} — edits change every scene that calls it. Double-click to open.', { name: ce.eventName }) : `${hs.name} (${hs.trigger})`}
                            >
                                {isPoly && (
                                    <PolygonShapeSVG
                                        points={hs.points!}
                                        fill={hs.visible ? (hs.highlightColor || 'rgba(99,102,241,0.25)') : 'rgba(99,102,241,0.10)'}
                                        stroke={outline}
                                    />
                                )}
                                {isPoly && isSelectedEl(hs.id) && !isDragging && !isResizing && (
                                    <PolygonVertexEditor
                                        points={hs.points!}
                                        parentSize={{ width: (stageSize.width * displayW) / 100, height: (stageSize.height * displayH) / 100 }}
                                        selected
                                        fill="transparent"
                                        stroke="transparent"
                                        rotationDeg={liveRot('hotspot', hs.id, hs.rotation) || undefined}
                                        flipX={hs.flipX}
                                        flipY={hs.flipY}
                                        onCommit={points => applyCommandUpdate(hs.id, { points })}
                                    />
                                )}
                                <span className="relative text-[10px] text-white/90 px-1 py-0.5 rounded bg-black/50 pointer-events-none truncate max-w-full">
                                    🎯 {hs.name}
                                </span>
                                {ce && <CeBadge name={ce.eventName} />}
                                {isSelectedEl(hs.id) && <SelectionFrame radius={!isPoly && hs.shape === 'circle' ? '50%' : (isPoly ? 3 : 8)} />}
                                {isSelectedEl(hs.id) && <ResizeHandles title={t('dragToResize')} mirrored={!!hs.flipX !== !!hs.flipY}
                                    onStart={(e, c) => startCornerResize(e, 'hotspot', hs.id, c, { x: hs.x, y: hs.y, ax: 0, ay: 0, rotation: hs.rotation,
                                        scaleX: hs.flipX ? -1 : 1, scaleY: hs.flipY ? -1 : 1, size: { width: hs.width, height: hs.height } })} />}
                                {isSelectedEl(hs.id) && !isDragging && <RotateHandle title={t('dragToRotate')} place={gripPlace(displayY + displayH)}
                                    onStart={e => startRotate(e, 'hotspot', hs.id, hs.rotation)} />}
                            </div>
                            {isResizing && overlayResizeSize && <ResizeReadout kind="hotspot" size={overlayResizeSize} x={displayX} y={displayY} ax={0} ay={0} />}
                            {isDragging && overlayDragOffset && (
                                <div className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
                                     style={{ left: `${overlayDragOffset.x}%`, top: `${overlayDragOffset.y}%`, transform: 'translate(0, -120%)', zIndex: 999 }}>
                                    {overlayDragOffset.x}%, {overlayDragOffset.y}%
                                </div>
                            )}
                        </React.Fragment>
                    );
                })}

                {rotateDrag && rotateLive && (
                    <div data-vn-rotate-readout="" className="absolute bg-black/80 text-sky-300 text-[10px] px-2 py-0.5 rounded whitespace-nowrap pointer-events-none"
                        style={{ left: `${rotateLive.x}%`, top: `${rotateLive.y}%`, transform: `translate(${rotateLive.x > 85 ? 'calc(-100% - 14px)' : '14px'}, ${rotateLive.y > 85 ? 'calc(-100% - 14px)' : '14px'})`, zIndex: 100001 }}>
                        {rotateLive.deg}°
                    </div>
                )}
                {stageState.screen.tint !== 'transparent' && <div className="absolute inset-0 pointer-events-none" style={{backgroundColor:stageState.screen.tint,opacity:resolveVarNumber(stageState.variables,stageState.screen.tintOpacityVariableId,stageState.screen.tintOpacity ?? 100,{min:0,max:100})/100,zIndex:10}} />}
                {[true,false].map(below=>{const effects=stageState.screen.overlayEffects.filter(e=>((['fog','haze','smoke'].includes(e.type)&&!e.params?.aboveCharacters)||e.type==='glitch')===below).map(e=>({...e,intensity:resolveVarNumber(stageState.variables,e.intensityVariableId,e.intensity,{min:0,max:1})}));return effects.length ? <div key={String(below)} className="absolute inset-0 pointer-events-none" style={{zIndex:below?4:40}}><ScreenOverlayEffects width={stageSize.width} height={stageSize.height} effects={effects} className="absolute inset-0 pointer-events-none" /></div> : null;})}
                {roomSettings?.enabled && renderLightMarkers()}
                {traceCommandId && (
                    <PolygonTraceOverlay
                        getStageRect={() => (roomRef.current ?? stageRef.current)?.getBoundingClientRect() ?? null}
                        onCommit={res => {
                            applyCommandUpdate(traceCommandId, { x: res.x, y: res.y, width: res.width, height: res.height, shape: 'poly', points: res.points });
                            setTraceCommandId(null);
                        }}
                        onCancel={() => setTraceCommandId(null)}
                    />
                )}

                {roomSettings?.enabled && <CanvasSnapGuides guides={overlaySnapGuides} />}
                </LookAroundRoom>
                {currentDialogue && renderDialogueBox(currentDialogue)}
                {(() => {
                    const kept = (stageState.keptDialogue || []).filter(k => k.characterId !== currentDialogue?.characterId);
                    if (!kept.length) return null;
                    const keyOf = (d: { characterId: string | null; textboxThemeId?: string | null }) => placementKey(speakerLook(project as any, d.characterId, d.textboxThemeId), d.characterId);
                    const steps = keptStackIndexes(kept.map(keyOf), currentDialogue ? keyOf(currentDialogue) : null);
                    return kept.map((k, i) => <React.Fragment key={`kept-${k.characterId ?? 'narrator'}`}>{renderDialogueBox(k, steps[i])}</React.Fragment>);
                })()}
                {currentDialogue && renderQuickMenu()}
                {currentChoices && renderChoiceMenu(currentChoices)}
                {stageState.textInput && renderInputBox(stageState.textInput)}
                {!roomSettings?.enabled && renderLightMarkers()}

                 {stageState.flash && (
                    <div className="absolute inset-0 z-50" style={{ backgroundColor: stageState.flash.color, opacity: 0.7 }}></div>
                )}
                {showCommandIndicators && stageState.commandIndicator && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/70 p-4 rounded-lg text-center z-50">
                        <h4 className="font-bold text-sky-400 text-lg">{stageState.commandIndicator.type.replace(/([A-Z])/g, ' $1').trim()}</h4>
                        <p>{stageState.commandIndicator.details}</p>
                    </div>
                )}
                
                {showVariableState && (
                    <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-sm p-2.5 rounded-lg text-xs max-w-xs max-h-56 overflow-y-auto z-[8000] border border-white/10 shadow-xl">
                        <h4 className="font-bold mb-1.5 flex items-center gap-1.5 text-sky-300"><VariablesIcon className="w-3.5 h-3.5" />{t('variableStateHeading')}</h4>
                        {Object.keys(currentVariables).length === 0 ? (
                            <p className="text-[var(--text-muted)] italic">{t('variableStateEmpty')}</p>
                        ) : (
                            <ul className="space-y-0.5">
                                {Object.entries(currentVariables).map(([id, value]) => {
                                    const def = project.variables[id];
                                    const varName = def?.name || id;
                                    const bl = resolveBoolLabels(def, t('boolOn'), t('boolOff'));
                                    const display = def?.type === 'boolean' ? (value ? bl.yes : bl.no) : String(value);
                                    const band = def?.type === 'number' ? resolveBand(def, value) : null;
                                    return (
                                        <li key={id} className="flex items-center justify-between gap-3">
                                            <span className="text-slate-300 truncate flex items-center gap-1">
                                                {def?.icon && <span>{def.icon}</span>}
                                                <span className="truncate">{varName}</span>
                                            </span>
                                            <span className="flex items-center gap-1 flex-shrink-0">
                                                {band && (
                                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] leading-none whitespace-nowrap"
                                                        style={{
                                                            background: `color-mix(in srgb, ${band.color ?? '#94a3b8'} 25%, transparent)`,
                                                            color: band.color ?? '#cbd5e1',
                                                        }}>
                                                        {band.icon ? `${band.icon} ` : ''}{band.name}
                                                    </span>
                                                )}
                                                <span className="font-mono text-white">{display}</span>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                )}

                 <CanvasEdgeFrame />

                 {showHudOverlays && hudInteractiveElements.map((el: any) => (
                    <div
                        key={`hud-${el.id}`}
                        className="absolute pointer-events-none"
                        style={{
                            left: `${el.x}%`, top: `${el.y}%`, width: `${el.width}%`, height: `${el.height}%`,
                            border: '1.5px dashed rgba(251,191,36,0.75)',
                            background: 'rgba(251,191,36,0.07)',
                            borderRadius: el.shape === 'circle' ? '50%' : 4,
                            zIndex: 9997,
                        }}
                    >
                        <span className={`absolute left-0 text-[9px] font-semibold px-1 py-px rounded-sm whitespace-nowrap ${el.y < 5 ? 'top-0.5' : '-top-0.5 -translate-y-full'}`} style={{ background: 'rgba(251,191,36,0.9)', color: '#1a1a1a' }}>
                            {t('hudOverlayLabel', 'HUD')} · {el.name || el.type}
                        </span>
                    </div>
                 ))}

                 {!roomSettings?.enabled && <CanvasSnapGuides guides={overlaySnapGuides} />}

                 {selectedCmd?.type === CommandType.ShowCharacter && selectedCmdId && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 editor-canvas-panel rounded-lg px-1.5 py-1 z-[8000] shadow-lg">
                        <span className="text-[10px] text-[var(--text-muted)] px-1">{t('characterSize')}</span>
                        <button data-editor-canvas-button onClick={() => commitCharFit(selectedCmdId, 'height', (selectedCmd as ShowCharacterCommand).contentBox)} title={t('fitHeightTip')} className="text-[10px] px-2 py-1 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70 text-[var(--text-primary)]">{t('fitHeight')}</button>
                        <button data-editor-canvas-button onClick={() => commitCharFit(selectedCmdId, 'width', (selectedCmd as ShowCharacterCommand).contentBox)} title={t('fitWidthTip')} className="text-[10px] px-2 py-1 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70 text-[var(--text-primary)]">{t('fitWidth')}</button>
                        <button data-editor-canvas-button onClick={() => commitCharScale(selectedCmdId, 1)} title={t('resetSizeTip')} className="text-[10px] px-2 py-1 rounded bg-[var(--bg-secondary)] hover:bg-sky-600/70 text-[var(--text-primary)]">{t('resetSize')}</button>
                    </div>
                 )}

                 {bare && <div className="absolute top-2 right-2 flex flex-col gap-2 z-[8000] items-end">
                    <button data-editor-canvas-button
                        aria-expanded={!chromeCollapsed}
                        onClick={() => setChromeCollapsed(s => !s)}
                        className="flex items-center justify-center w-6 h-6 rounded-lg text-xs border bg-[var(--bg-primary)]/70 border-[var(--border-default)]/40 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]/90"
                        title={chromeCollapsed ? t('chromeShow', 'Show canvas buttons') : t('chromeHide', 'Hide canvas buttons (they can cover art you are aligning)')}
                    >
                        {chromeCollapsed ? '◂' : '▸'}
                    </button>
                     {!chromeCollapsed && canvasToggles(false)}
                 </div>}

                 <CanvasZoomControls zoom={zoomCtl} realPercent={viewportSize.width > 0 ? Math.round(viewportSize.width / (project.gameResolution?.width || 1920) * 100) : undefined} />
                </div>
            </div>
    );

    if (bare) {
        return (
            <div className={`flex flex-col overflow-hidden ${className || ''}`} style={{ height: style?.height || '100%', ...style }}>
                {stageInner}
            </div>
        );
    }

    return (
        <Panel
            title={t('consistentSample', 'Stage · project defaults · middle random sample')}
            rightHeaderContent={<div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">{canvasToggles(true)}<button ref={explanationButton} type="button" aria-label={t('explanation.toggle','Staging explanation')} aria-expanded={!explanationDismissed} aria-controls={explanationId}
                onClick={()=>setExplanationHidden(!explanationDismissed)} className="text-xs underline rounded px-1 shrink-0 focus-visible:outline">{t('explanation.help','Help')}</button>{headerAction}</div>}
            className={className}
            style={{
                height: style?.height || 'var(--canvas-height)',
                ...style
            }}
        >
            <div id={explanationId} hidden={explanationDismissed} className="shrink-0 px-3 py-1 text-xs text-[var(--text-secondary)]">
                <button type="button" className="float-right ml-2 px-1 rounded focus-visible:outline" aria-label={t('explanation.dismiss','Dismiss staging explanation')} title={t('explanation.dismiss','Dismiss staging explanation')}
                    onClick={()=>{setExplanationHidden(true);explanationButton.current?.focus();}}><span aria-hidden="true">×</span></button>
                {<p>{t('consistentSampleHelp', 'This canvas shows a still preview using your defaults and selected branches. Random values use the middle of their range. Use Play to see waits, jumps, scripts and interaction.')}</p>}
                <p>{t('f06.stage.scope','This is a layout preview, so time doesn’t pass here. Animations, videos, particles, moving lights and timed effects only run when you use Play.')}</p>
            </div>
            {stageInner}
        </Panel>
    );
};

export default StagingArea;
