import { useRememberedState } from '../hooks/useRememberedState';
import { uiMovePatch } from '../utils/uiMovePatch';
import { isEditorShortcutBlocked } from '../utils/editorShortcuts';
import PhonePlaySample from './PhonePlaySample';
import UIPlaySample from './UIPlaySample';
import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { VNProject } from '../types/project';
import { VNProjectUI, QuickMenuButtonKey } from '../features/ui/types';
import { PHONE_GLYPHS } from '../features/ui/phoneIcons';
import { VNID } from '../types';
import { useProject } from '../contexts/ProjectContext';
import { isManagerWindow, isMultiWindowSupported, openManagerWindow, syncInGameState, onInGameStateUpdate, type InGameUIState } from '../utils/windowManager';
import { useTranslation } from 'react-i18next';
import { SingleChoiceButton } from './choice/ChoiceButtonsView';
import ResizableDraggable from './menu-editor/ResizableDraggable';
import CanvasSnapGuides from './menu-editor/CanvasSnapGuides';
import CanvasEdgeFrame from './ui/CanvasEdgeFrame';
import { SnapRect, SnapGuide } from '../utils/canvasSnap';
import TextboxThemeManager from './ui/TextboxThemeManager';
import SceneTransitionManager, { SceneTransitionCanvasPreview } from './ui/SceneTransitionManager';
import { resolveFieldUrl } from '../utils/assetStore';
import { resolveInputChrome } from './chrome/uiChromeStyle';
import { quickMenuLabel } from './quickmenu/quickMenuChrome';
import { ChatBubbleIcon, BookmarkSquareIcon, PencilIcon, ChevronDownIcon, ChevronRightIcon, QuestionMarkIcon, FilmIcon, BranchIcon, BookOpenIcon, AdjustmentsIcon, ComputerIcon, DocumentTextIcon, SwatchIcon } from './icons';
import PreviewOverBar, { DEFAULT_PREVIEW_CHOICE, InGamePreviewChoice, previewBackgroundAsset } from './in-game-ui/PreviewOverBar';
import DialogueTabs, { DialogueTab } from './in-game-ui/DialogueTabs';
import CharacterComposite from './ui/CharacterComposite';
import { InGameUIElement, getDialogueRect, getNameboxRect, getChoiceRect, getDialogueTextRect, getChoiceSlotRects, getInputRect, getPhoneRect, getPhoneButtonRects, getQuickMenuRect, getQuickMenuButtonRects } from './in-game-ui/layout';
import { DialogueBoxPreview, DialogueTextPreview, NameBoxPreview, ChoiceButtonsPreview, InputBoxPreview, QuickMenuPreview, QuickMenuButtonPreview, ConfirmVariant, CONFIRM_VARIANTS, confirmVariantLabel, PhonePreview, PhoneBannerPreview, PhoneBadgePreview, PhoneCallPreview, HistoryPreview, ConfirmDialogPreview, ConfirmFreePart } from './in-game-ui/previews';
import InGameUIPropsEditor from './in-game-ui/props/InGameUIPropsEditor';
import { characterThumbnail } from '../features/character/thumbnail';
export type { InGameUIElement } from './in-game-ui/layout';

interface ElementConfig {
    id: InGameUIElement;
    group: 'screen' | 'game' | 'dialogue';
    label: string;
    icon: React.ReactNode;
    description: string;
}

const ELEMENTS: ElementConfig[] = [
    { id: 'dialogueBox',      group: 'screen', label: 'Dialogue Box',      icon: <ChatBubbleIcon className="w-4 h-4" />,      description: 'Text box, name tag and textbox themes' },
    { id: 'choiceButtons',    group: 'screen', label: 'Choice Buttons',    icon: <BranchIcon className="w-4 h-4" />,          description: 'Player choice / decision buttons' },
    { id: 'inputBox',         group: 'screen', label: 'Text Input',        icon: <PencilIcon className="w-4 h-4" />,          description: 'Player text input prompt box' },
    { id: 'quickMenu',        group: 'screen', label: 'Quick Menu',        icon: <AdjustmentsIcon className="w-4 h-4" />,     description: 'Skip, Auto, Log, Back buttons' },
    { id: 'history',          group: 'screen', label: 'Text History',      icon: <BookOpenIcon className="w-4 h-4" />,        description: 'The scrollback log of past dialogue' },
    { id: 'confirmDialogs',   group: 'screen', label: 'Confirm Dialogs',   icon: <QuestionMarkIcon className="w-4 h-4" />,    description: 'Quit & New Game confirmation popups' },
    { id: 'phone',            group: 'screen', label: 'Phone',             icon: <ComputerIcon className="w-4 h-4" />,        description: 'In-game cellphone & messaging' },
    { id: 'sceneTransitions', group: 'game',   label: 'Scene Transitions', icon: <FilmIcon className="w-4 h-4" />,            description: 'Your own scene-change animations (closing + opening)' },
    { id: 'playback',         group: 'game',   label: 'Player Labels',     icon: <DocumentTextIcon className="w-4 h-4" />,    description: 'Words on built-in controls and the skip hint' },
    { id: 'nameBox',          group: 'dialogue', label: 'Name Box',        icon: <BookmarkSquareIcon className="w-4 h-4" />,  description: 'Character name label above dialogue' },
    { id: 'textboxThemes',    group: 'dialogue', label: 'Character Textboxes', icon: <SwatchIcon className="w-4 h-4" />,          description: 'Reusable per-character dialogue box designs' },
];
const SIDEBAR_GROUPS: { id: 'screen' | 'game'; labelKey: string; fallback: string }[] = [
    { id: 'screen', labelKey: 'inGameUi.groupOnScreen', fallback: 'On screen' },
    { id: 'game', labelKey: 'inGameUi.groupGameWide', fallback: 'Game-wide' },
];
const DIALOGUE_FAMILY: InGameUIElement[] = ['dialogueBox', 'nameBox', 'textboxThemes'];


const SnapGuideOverlay: React.FC<{ gridSize: number }> = ({ gridSize }) => {
    const lines: React.ReactNode[] = [];
    for (let i = gridSize; i < 100; i += gridSize) {
        lines.push(
            <div key={`v${i}`} className="absolute top-0 bottom-0" style={{ left: `${i}%`, width: 0, borderLeft: '1px dashed rgba(56,189,248,0.15)' }} />,
            <div key={`h${i}`} className="absolute left-0 right-0" style={{ top: `${i}%`, height: 0, borderTop: '1px dashed rgba(56,189,248,0.15)' }} />,
        );
    }
    lines.push(
        <div key="cx" className="absolute top-0 bottom-0" style={{ left: '50%', width: 0, borderLeft: '1px dashed rgba(56,189,248,0.3)' }} />,
        <div key="cy" className="absolute left-0 right-0" style={{ top: '50%', height: 0, borderTop: '1px dashed rgba(56,189,248,0.3)' }} />,
    );
    return <div className="absolute inset-0 pointer-events-none z-0">{lines}</div>;
};


interface InGameUIEditorProps {
    project: VNProject;
    showTree?: boolean;
    showCanvas?: boolean;
    showProperties?: boolean;
}

const InGameUIEditor: React.FC<InGameUIEditorProps> = ({ project, showTree = true, showCanvas = true, showProperties = true }) => {
    const [showPlaySample,setShowPlaySample]=useState(false);
    const { t } = useTranslation('ui');
    const { dispatch } = useProject();
    const seedInGame = (typeof window !== 'undefined' && (!(window as any).__FLOURISH_INGAME_PROJECT__ || (window as any).__FLOURISH_INGAME_PROJECT__===project.id) ? (window as any).__FLOURISH_INGAME_STATE__ : null) as InGameUIState | null;
    const knownSection = (v: unknown) => ELEMENTS.some(e => e.id === v) ? v as InGameUIElement : null;
    const [selectedElement, setSelectedElement] = useRememberedState<InGameUIElement | null>(project.id,'inGame.section',r=>knownSection(r) ?? knownSection(seedInGame?.selectedElement) ?? 'dialogueBox');
    const [selectedThemeId, setSelectedThemeId] = useRememberedState<VNID | null>(project.id,'inGame.theme',r=>r && project.textboxThemes?.[r] ? r : seedInGame?.selectedThemeId ?? null);
    const [dialogueView, setDialogueView] = useRememberedState<'box' | 'text'>(project.id, 'inGame.dialogueView', r => r ?? 'box');
    const [previewChoice, setPreviewChoice] = useRememberedState<InGamePreviewChoice>(project.id, 'inGame.previewOver', r => ({ ...DEFAULT_PREVIEW_CHOICE, ...(r || {}) }));
    const [selectedTransitionId, setSelectedTransitionId] = useRememberedState<VNID | null>(project.id,'inGame.transition',r=>r ?? null);
    const [expandedSections, setExpandedSections] = useState<Set<InGameUIElement>>(() => {
        try {
            const raw = localStorage.getItem('flourish.inGameUi.expandedSections');
            return raw ? new Set(JSON.parse(raw) as InGameUIElement[]) : new Set<InGameUIElement>();
        } catch { return new Set<InGameUIElement>(); }
    });
    useEffect(() => {
        try { localStorage.setItem('flourish.inGameUi.expandedSections', JSON.stringify(Array.from(expandedSections))); } catch {}
    }, [expandedSections]);
    const [selectedTreeChild, setSelectedTreeChild] = useState<string | null>(null);
    const [transitionPreviewNonce, setTransitionPreviewNonce] = useState(0);
    const [confirmPreviewVariant, setConfirmPreviewVariant] = useState<ConfirmVariant>((seedInGame?.confirmPreviewVariant as ConfirmVariant) ?? 'newGame');
    const [phonePreviewView, setPhonePreviewView] = useState<'phone' | 'contacts' | 'notification' | 'badge' | 'call'>((seedInGame?.phonePreviewView as any) ?? 'phone');
    const [showSnapGuides, setShowSnapGuides] = useState(false);
    const [snapEnabled, setSnapEnabled] = useState(false);
    const [inGameSnapGuides, setInGameSnapGuides] = useState<SnapGuide[]>([]);
    const stageRef = useRef<HTMLDivElement>(null);
    const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

    const isFocusedRef = useRef<boolean>(typeof document !== 'undefined' ? document.hasFocus() : false);
    useEffect(() => {
        const onFocus = () => { isFocusedRef.current = true; };
        const onBlur = () => { isFocusedRef.current = false; };
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        return () => { window.removeEventListener('focus', onFocus); window.removeEventListener('blur', onBlur); };
    }, []);
    useEffect(() => {
        const state: InGameUIState = { selectedElement, selectedThemeId, confirmPreviewVariant, phonePreviewView };
        (window as any).__FLOURISH_INGAME_STATE__ = state; (window as any).__FLOURISH_INGAME_PROJECT__=project.id;
        if (isFocusedRef.current) syncInGameState(state);
    }, [selectedElement, selectedThemeId, confirmPreviewVariant, phonePreviewView]);
    useEffect(() => {
        onInGameStateUpdate((s) => {
            if (isFocusedRef.current || !s) return;
            (window as any).__FLOURISH_INGAME_STATE__ = s;
            setSelectedElement((s.selectedElement as InGameUIElement) ?? null);
            setSelectedThemeId(s.selectedThemeId ?? null);
            setConfirmPreviewVariant(s.confirmPreviewVariant as ConfirmVariant);
            setPhonePreviewView((s.phonePreviewView as any) ?? 'phone');
        });
    }, []);

    const ui = project.ui;
    const gameW = project.gameResolution?.width || 1920;
    const gameH = project.gameResolution?.height || 1080;

    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const obs = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect;
            setStageSize({ width, height });
        });
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => setShowSnapGuides(e.shiftKey);
        window.addEventListener('keydown', onKey);
        window.addEventListener('keyup', onKey);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); };
    }, []);

    const updateUI = useCallback((updates: Partial<VNProjectUI>) => {
        dispatch({ type: 'UPDATE_UI', payload: updates });
    }, [dispatch]);

    const dialogueRect = useMemo(() => getDialogueRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const nameboxRect = useMemo(() => getNameboxRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const choiceContainerRect = useMemo(() => getChoiceRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const [choiceStackCanvasPx, setChoiceStackCanvasPx] = useState(0);
    const [choiceRows, setChoiceRows] = useState(1);
    const measureChoices = useCallback((px:number, rows?:number) => {setChoiceStackCanvasPx(px);setChoiceRows(rows ?? 3);}, []);
    const CHOICE_GAP_GAME_PX = 12;
    const CHOICE_SAMPLES = 3;
    const choiceRect = useMemo(() => {
        const c = choiceContainerRect;
        let stackHPct: number;
        if (ui.choiceLayout === 'horizontal' && choiceStackCanvasPx > 0 && stageSize.height > 0) {
            stackHPct = choiceStackCanvasPx / stageSize.height * 100;
        } else if (ui.choiceButtonHeight) {
            stackHPct = (CHOICE_SAMPLES * ui.choiceButtonHeight + CHOICE_SAMPLES * CHOICE_GAP_GAME_PX) * 100 / gameH;
        } else if (choiceStackCanvasPx > 0 && stageSize.height > 0) {
            stackHPct = choiceStackCanvasPx / stageSize.height * 100;
        } else {
            stackHPct = c.height;
        }
        return { x: c.x, y: c.y + (c.height - stackHPct) / 2, width: c.width, height: stackHPct };
    }, [choiceContainerRect, ui.choiceButtonHeight, ui.choiceLayout, choiceStackCanvasPx, stageSize.height, gameH]);
    const inputRect = useMemo(() => getInputRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const quickMenuRect = useMemo(() => getQuickMenuRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const phoneRect = useMemo(() => getPhoneRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const [phoneInset, setPhoneInset] = useState({x:0,y:0,width:1,height:1});
    const measurePhoneInner = useCallback((r: typeof phoneInset) => setPhoneInset(old => Object.keys(r).every(k => Math.abs(r[k]-old[k]) < 0.00001) ? old : r), []);
    const phoneInnerRect = useMemo(() => ({x:phoneRect.x+phoneInset.x*phoneRect.width,y:phoneRect.y+phoneInset.y*phoneRect.height,width:phoneInset.width*phoneRect.width,height:phoneInset.height*phoneRect.height}),[phoneRect,phoneInset]);
    const phoneButtonRects = useMemo(() => getPhoneButtonRects(ui, gameW, gameH, phoneInnerRect), [ui, gameW, gameH, phoneInnerRect]);

    const handleDragDialogue = useCallback((u: {x:number;y:number;width:number;height:number}) => {
        updateUI(uiMovePatch(dialogueRect,u,{x:'dialogueBoxX',y:'dialogueBoxY',width:'dialogueBoxWidth',height:'dialogueBoxHeight'},1,gameH/100));
    },[updateUI,gameH,dialogueRect]);

    const handleDragNamebox = useCallback((u: {x:number;y:number;width:number;height:number}) => {
        updateUI(uiMovePatch(nameboxRect,u,{x:'nameboxX',y:'nameboxY',width:'nameboxWidth',height:'nameboxHeight'}));
    },[updateUI,nameboxRect]);

    const handleDragChoice = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const heightChanged = Math.abs(u.height - choiceRect.height) > 0.05;
        const widthChanged = Math.abs(u.width - choiceRect.width) > 0.05;
        const patch: Partial<VNProjectUI> = {};
        let containerHPct = choiceContainerRect.height;
        if (heightChanged) {
            const stackGamePx = u.height * gameH / 100;
            const rows = ui.choiceLayout === 'horizontal' ? choiceRows : CHOICE_SAMPLES;
            const gaps = ui.choiceLayout === 'horizontal' ? Math.max(0, rows-1) : CHOICE_SAMPLES;
            const perButton = Math.max(8, Math.round((stackGamePx - gaps * CHOICE_GAP_GAME_PX) / rows));
            patch.choiceButtonHeight = perButton;
            containerHPct = perButton * 100 / gameH;
        }
        if (widthChanged) patch.choiceButtonWidth = Math.round(u.width * (gameW / 100));
        const stackHPct = heightChanged ? u.height : choiceRect.height;
        patch.choiceButtonX = u.x;
        patch.choiceButtonY = u.y - (containerHPct - stackHPct) / 2;
        updateUI(patch);
    }, [updateUI, gameW, gameH, choiceRect, choiceContainerRect, ui.choiceLayout, choiceRows]);

    const handleDragInput = useCallback((u: {x:number;y:number;width:number;height:number}) => {
        updateUI(uiMovePatch(inputRect,u,{x:'inputBoxX',y:'inputBoxY',width:'inputBoxWidth',height:'inputBoxHeight'},gameW/100,gameH/100));
    },[updateUI,gameW,gameH,inputRect]);

    const handleDragQuickMenu = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        updateUI({ quickMenuX: u.x, quickMenuY: u.y, quickMenuWidth: u.width, quickMenuHeight: u.height });
    }, [updateUI]);

    const handleDragPhone = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const scale = (ui.phoneScale ?? 100) / 100 || 1;
        updateUI({ phoneX: u.x, phoneY: u.y, phoneWidth: u.width / scale, phoneHeight: u.height / scale });
    }, [updateUI, ui.phoneScale]);

    const handleDragPhoneButton = useCallback((id: string, u: { x: number; y: number; width: number; height: number }) => {
        const phone = phoneInnerRect;
        if (!phone.width || !phone.height) return;
        const x = ((u.x - phone.x) / phone.width) * 100;
        const y = ((u.y - phone.y) / phone.height) * 100;
        const width = (u.width / phone.width) * 100;
        const height = (u.height / phone.height) * 100;
        updateUI({ phoneButtons: (ui.phoneButtons || []).map(b => b.id === id ? { ...b, x, y, width, height } : b) });
    }, [updateUI, ui, gameW, gameH, phoneInnerRect]);

    const handleDragBadge = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const sizePx = Math.max(6, Math.min(96, Math.round((u.height / 100) * gameH)));
        updateUI({ phoneBadgeX: u.x, phoneBadgeY: u.y, phoneBadgeSize: sizePx });
    }, [updateUI, gameH]);
    const handleDragBanner = useCallback((u: { x: number; y: number }) => {
        updateUI({ phoneNotifX: u.x, phoneNotifY: u.y });
    }, [updateUI]);
    const handleDragCallPortrait = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        updateUI({ phoneCallPortraitX: Math.round(u.x), phoneCallPortraitY: Math.round(u.y), phoneCallPortraitSize: Math.max(8, Math.min(60, Math.round(u.width))) });
    }, [updateUI]);
    const handleDragContactsRegion = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const phone = getPhoneRect(ui, gameW, gameH);
        if (!phone.width || !phone.height) return;
        updateUI({ phoneContactsRegion: {
            x: ((u.x - phone.x) / phone.width) * 100,
            y: ((u.y - phone.y) / phone.height) * 100,
            width: (u.width / phone.width) * 100,
            height: (u.height / phone.height) * 100,
        } });
    }, [updateUI, ui, gameW, gameH]);

    const handleDragQuickMenuButton = useCallback((key: string, isCustom: boolean, u: { x: number; y: number; width: number; height: number }) => {
        if (isCustom) {
            const customs = ui.quickMenuCustomButtons || [];
            updateUI({ quickMenuCustomButtons: customs.map(c => c.id === key ? { ...c, x: u.x, y: u.y, width: u.width, height: u.height } : c) });
        } else {
            const prev = ui.quickMenuButtons || {};
            updateUI({ quickMenuButtons: { ...prev, [key as QuickMenuButtonKey]: { ...prev[key as QuickMenuButtonKey], x: u.x, y: u.y, width: u.width, height: u.height } } });
        }
    }, [ui.quickMenuButtons, ui.quickMenuCustomButtons, updateUI]);

    const quickMenuButtonRects = useMemo(() => getQuickMenuButtonRects(ui, gameW, gameH), [ui, gameW, gameH]);
    const quickMenuIndependent = !!ui.quickMenuIndependentLayout && selectedElement === 'quickMenu' && ui.quickMenuPosition !== 'hidden';
    const choiceFreeIndependent = selectedElement === 'choiceButtons' && (ui as any).choiceLayout === 'free';
    const dialogueTextSeparate = !!(ui as any).dialogueTextSeparate;
    const dialogueTextRect = useMemo(() => getDialogueTextRect(ui, gameW, gameH), [ui, gameW, gameH]);
    const handleDragDialogueText = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const box = getDialogueRect(ui, gameW, gameH);
        const follows = (ui as any).dialogueTextFollowsBox ?? true;
        updateUI({
            dialogueTextX: follows ? u.x - box.x : u.x,
            dialogueTextY: follows ? u.y - box.y : u.y,
            dialogueTextWidth: u.width,
            dialogueTextHeight: u.height,
        } as any);
    }, [ui, updateUI, gameW, gameH]);
    const choiceSlotRects = useMemo(() => getChoiceSlotRects(ui), [ui]);
    const handleDragChoiceSlot = useCallback((i: number, u: { x: number; y: number; width: number; height: number }) => {
        const slots = getChoiceSlotRects(ui).map(s => ({ ...s.rect }));
        while (slots.length <= i) slots.push({ x: 34 + slots.length * 2, y: 40 + slots.length * 12, width: 25, height: 9 });
        slots[i] = { x: u.x, y: u.y, width: u.width, height: u.height };
        updateUI({ choiceOptionRects: slots } as any);
    }, [ui, updateUI]);
    const phoneButtonsIndependent = selectedElement === 'phone' && phonePreviewView === 'phone' && ui.phoneButtonLayout === 'free';

    const confirmEff = { ...(ui.confirmDialogs || {}), ...(ui.confirmDialogs?.variants?.[confirmPreviewVariant] || {}) };
    const confirmIndependent = selectedElement === 'confirmDialogs' && !!confirmEff.independentLayout && !!confirmEff.boxRect;
    const handleDragConfirmRect = useCallback((which: 'boxRect' | 'confirmRect' | 'cancelRect', u: { x: number; y: number; width: number; height: number }) => {
        const prev = ui.confirmDialogs || {};
        const vk = confirmPreviewVariant;
        const prevV = prev.variants?.[vk] || {};
        updateUI({ confirmDialogs: { ...prev, variants: { ...(prev.variants || {}), [vk]: { ...prevV, [which]: { x: u.x, y: u.y, width: u.width, height: u.height } } } } });
    }, [ui.confirmDialogs, confirmPreviewVariant, updateUI]);

    const [confirmBoxCanvasRect, setConfirmBoxCanvasRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
    const noteConfirmBox = useCallback((box: { x: number; y: number; width: number; height: number } | null) => setConfirmBoxCanvasRect(prev =>
        prev === box || (prev && box && (['x', 'y', 'width', 'height'] as const).every(k => Math.abs(prev[k] - box[k]) < 0.001)) ? prev : box), []);
    const handleResizeConfirmAuto = useCallback((u: { x: number; y: number; width: number; height: number }) => {
        const base = confirmBoxCanvasRect;
        if (!base) return;
        const changed = Math.abs(u.width - base.width) > 0.05 || Math.abs(u.height - base.height) > 0.05;
        if (!changed) return;
        const prev = ui.confirmDialogs || {};
        const vk = confirmPreviewVariant;
        const prevV = prev.variants?.[vk] || {};
        updateUI({ confirmDialogs: { ...prev, variants: { ...(prev.variants || {}), [vk]: { ...prevV, dialogWidthPct: Math.round(u.width * 10) / 10, dialogHeightPct: Math.round(u.height * 10) / 10 } } } });
    }, [confirmBoxCanvasRect, ui.confirmDialogs, confirmPreviewVariant, updateUI]);

    const isHidden = (el: InGameUIElement) => el === 'quickMenu' && ui.quickMenuPosition === 'hidden';

    const sectionChildren = useCallback((id: InGameUIElement): { key: string; label: string }[] => {
        switch (id) {
            case 'dialogueBox':
                return (ui as any).dialogueTextSeparate
                    ? [{ key: 'textArea', label: t('inGameUi.dialogueTextArea', 'Text area') }]
                    : [];
            case 'choiceButtons':
                return (ui as any).choiceLayout === 'free'
                    ? getChoiceSlotRects(ui).map(s => ({ key: `slot-${s.index}`, label: `${t('inGameUi.choiceSlot', 'Choice')} ${s.index + 1}` }))
                    : [];
            case 'quickMenu':
                return (ui.quickMenuIndependentLayout && ui.quickMenuPosition !== 'hidden')
                    ? getQuickMenuButtonRects(ui, gameW, gameH).map(b => ({ key: `qm-${b.key}`, label: b.isCustom ? b.label : t('inGameUi.qmLabels.' + b.key) }))
                    : [];
            case 'phone':
                return [
                    { key: 'phone', label: t('inGameUi.phoneViewPhone', 'Phone') },
                    { key: 'contacts', label: t('inGameUi.phoneViewContacts', 'Contacts') },
                    { key: 'notification', label: t('inGameUi.phoneViewBanner', 'Banner') },
                    { key: 'badge', label: t('inGameUi.phoneViewBadge', 'Badge') },
                    { key: 'call', label: t('inGameUi.phoneViewCall', 'Call') },
                ];
            case 'confirmDialogs':
                return CONFIRM_VARIANTS.map(v => ({ key: v, label: confirmVariantLabel(v, t) }));
            case 'textboxThemes':
                return Object.values(project.textboxThemes || {}).map((th: any) => ({ key: th.id, label: th.name || th.id }));
            case 'sceneTransitions':
                return Object.values(project.customTransitions || {}).map((tr: any) => ({ key: tr.id, label: tr.name || tr.id }));
            default:
                return [];
        }
    }, [ui, project.textboxThemes, project.customTransitions, gameW, gameH, t]);

    const handleTreeChildSelect = useCallback((sectionId: InGameUIElement, key: string) => {
        setSelectedElement(sectionId);
        setSelectedTreeChild(`${sectionId}:${key}`);
        if (sectionId === 'phone') setPhonePreviewView(key as 'phone' | 'contacts' | 'notification' | 'badge' | 'call');
        else if (sectionId === 'confirmDialogs') setConfirmPreviewVariant(key as ConfirmVariant);
        else if (sectionId === 'textboxThemes') setSelectedThemeId(key as VNID);
        else if (sectionId === 'sceneTransitions') setSelectedTransitionId(key as VNID);
    }, []);

    const isTreeChildActive = useCallback((sectionId: InGameUIElement, key: string): boolean => {
        if (selectedElement !== sectionId) return false;
        switch (sectionId) {
            case 'phone': return phonePreviewView === key;
            case 'confirmDialogs': return confirmPreviewVariant === key;
            case 'textboxThemes': return selectedThemeId === key;
            case 'sceneTransitions': return selectedTransitionId === key;
            default: return selectedTreeChild === `${sectionId}:${key}`;
        }
    }, [selectedElement, phonePreviewView, confirmPreviewVariant, selectedThemeId, selectedTransitionId, selectedTreeChild]);

    const stageBg = useMemo<React.CSSProperties>(() => {
        const bg = previewBackgroundAsset(project, previewChoice);
        const url = bg?.imageUrl ? (resolveFieldUrl(project.id, bg.imageUrl) || bg.imageUrl) : null;
        if (url) return { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' };
        return { backgroundColor: '#1e293b' };
    }, [project, previewChoice]);
    const previewCharacter = previewChoice.character ? project.characters?.[previewChoice.character] : undefined;
    const previewSpeakerName = previewChoice.speaker ? project.characters?.[previewChoice.speaker]?.name : undefined;
    const currentDialogueTab: DialogueTab = selectedElement === 'nameBox' ? 'nameTag' : selectedElement === 'textboxThemes' ? 'themes' : dialogueView === 'text' ? 'text' : 'box';
    const selectDialogueTab = (tab: DialogueTab) => {
        setSelectedTreeChild(null);
        if (tab === 'nameTag') setSelectedElement('nameBox');
        else if (tab === 'themes') setSelectedElement('textboxThemes');
        else { setSelectedElement('dialogueBox'); setDialogueView(tab); }
    };

    const elementRects: Partial<Record<InGameUIElement, { rect: ReturnType<typeof getDialogueRect>; handler: typeof handleDragDialogue; preview: React.ReactNode }>> = useMemo(() => ({
        dialogueBox:   { rect: dialogueRect,   handler: handleDragDialogue,  preview: <DialogueBoxPreview ui={ui} project={project} /> },
        nameBox:       { rect: nameboxRect,    handler: handleDragNamebox,   preview: <NameBoxPreview ui={ui} project={project} speakerName={previewSpeakerName} /> },
        choiceButtons: { rect: choiceRect,     handler: handleDragChoice,    preview: <ChoiceButtonsPreview ui={ui} project={project} onMeasureStack={measureChoices} /> },
        inputBox:      { rect: inputRect,      handler: handleDragInput,     preview: <InputBoxPreview ui={ui} project={project} /> },
        quickMenu:     { rect: quickMenuRect,  handler: handleDragQuickMenu, preview: <QuickMenuPreview ui={ui} project={project} /> },
        phone:         { rect: phoneRect,      handler: handleDragPhone,     preview: <PhonePreview ui={ui} project={project} /> },
    }), [dialogueRect, nameboxRect, choiceRect, inputRect, quickMenuRect, phoneRect, ui, project, previewSpeakerName,
         handleDragDialogue, handleDragNamebox, handleDragChoice, handleDragInput, handleDragQuickMenu, handleDragPhone]);

    const activeEl = selectedElement && !isHidden(selectedElement) ? elementRects[selectedElement] ?? null : null;

    const inGameSiblings = useMemo(() => {
        const out: SnapRect[] = [];
        (Object.keys(elementRects) as InGameUIElement[]).forEach(k => {
            if (k === selectedElement || isHidden(k)) return;
            const r = elementRects[k]?.rect;
            if (r) out.push({ x: r.x, y: r.y, width: r.width, height: r.height });
        });
        return out;
    }, [elementRects, selectedElement, ui.quickMenuPosition]);

    useEffect(() => {
        if (!activeEl) return;
        const onKey = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            const target = e.target as HTMLElement;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
            e.preventDefault();
            const step = e.shiftKey ? 2 : 0.5;
            const r = activeEl.rect;
            if (e.altKey) {
                const dw = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
                const dh = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
                activeEl.handler({ x: r.x, y: r.y, width: Math.max(2, r.width + dw), height: Math.max(2, r.height + dh) });
            } else {
                const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
                const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
                activeEl.handler({ x: r.x + dx, y: r.y + dy, width: r.width, height: r.height });
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [activeEl]);

    const themedUi = useMemo<VNProjectUI>(() => {
        if (selectedElement !== 'textboxThemes' || !selectedThemeId) return ui;
        const th = project.textboxThemes?.[selectedThemeId];
        if (!th) return ui;
        const merged = { ...ui } as Record<string, unknown>;
        Object.entries(th).forEach(([k, v]) => { if (k !== 'id' && k !== 'name' && v !== undefined) merged[k] = v; });
        return merged as unknown as VNProjectUI;
    }, [selectedElement, selectedThemeId, project.textboxThemes, ui]);

    return (
        <div className="flex h-full">
            {showTree && (
            <div className="bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col" style={{ width: 'var(--sidebar-width)' }}>
                <div className="p-4 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <ChatBubbleIcon className="w-5 h-5" />
                        {t('inGameUi.header')}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{t('inGameUi.selectHintPre')}<kbd className="px-1 bg-[var(--bg-tertiary)] rounded text-[10px]">Shift</kbd>{t('inGameUi.selectHintPost')}</p>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {SIDEBAR_GROUPS.map(group => (<React.Fragment key={group.id}>
                    <div className="px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">{t(group.labelKey, group.fallback)}</div>
                    {ELEMENTS.filter(el => el.group === group.id).map(el => {
                        const family = el.id === 'dialogueBox' ? DIALOGUE_FAMILY : [el.id];
                        const rowActive = !!selectedElement && family.includes(selectedElement);
                        const children = family.flatMap(section => sectionChildren(section).map(c => ({ ...c, section })));
                        const hasChildren = children.length > 0;
                        const isExpanded = hasChildren && expandedSections.has(el.id);
                        return (
                        <div key={el.id}>
                            <div
                                role="button"
                                tabIndex={0}
                                aria-current={rowActive ? 'true' : undefined}
                                onClick={() => { setSelectedElement(el.id); setSelectedTreeChild(null); }}
                                onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSelectedElement(el.id); setSelectedTreeChild(null); } }}
                                className={`w-full flex items-center gap-2 p-3 rounded-md text-left transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
                                    rowActive
                                        ? 'bg-sky-500/20 border border-sky-500/50 text-sky-300'
                                        : 'hover:bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                } ${isHidden(el.id) ? 'opacity-40' : ''}`}
                            >
                                <button
                                    onClick={e => {
                                        e.stopPropagation();
                                        if (!hasChildren) return;
                                        setExpandedSections(prev => {
                                            const next = new Set(prev);
                                            if (next.has(el.id)) next.delete(el.id); else next.add(el.id);
                                            return next;
                                        });
                                    }}
                                    className={`p-0.5 rounded flex-shrink-0 transition-colors ${
                                        hasChildren ? 'text-[var(--text-secondary)] hover:text-white' : 'text-[var(--text-muted)] opacity-30 cursor-default'
                                    }`}
                                    title={hasChildren ? (isExpanded ? t('manager.collapse') : t('manager.expand')) : undefined}
                                    disabled={!hasChildren}
                                >
                                    {isExpanded
                                        ? <ChevronDownIcon className="w-3 h-3" />
                                        : <ChevronRightIcon className="w-3 h-3" />}
                                </button>
                                <span className="flex-shrink-0">{el.icon}</span>
                                <div className="min-w-0 flex-grow">
                                    <span className="block text-sm font-medium truncate">{t('inGameUi.'+el.id)}</span>
                                    <span className="block text-[10px] text-[var(--text-muted)] truncate">{t(el.id === 'dialogueBox' ? 'inGameUi.dialogueFamilyDesc' : 'inGameUi.'+el.id+'Desc')}</span>
                                </div>
                                {hasChildren && (
                                    <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">{children.length}</span>
                                )}
                            </div>
                            {isExpanded && (
                                <div className="ml-6 mt-0.5 mb-1 border-l border-[var(--border-subtle)] pl-2 space-y-0.5">
                                    {children.map(c => (
                                        <div
                                            key={c.section + ':' + c.key}
                                            role="button"
                                            tabIndex={0}
                                            aria-current={isTreeChildActive(c.section, c.key) ? 'true' : undefined}
                                            onClick={e => { e.stopPropagation(); handleTreeChildSelect(c.section, c.key); }}
                                            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); handleTreeChildSelect(c.section, c.key); } }}
                                            className={`flex items-center gap-1.5 px-1.5 py-1 rounded cursor-pointer text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
                                                isTreeChildActive(c.section, c.key)
                                                    ? 'bg-sky-500/20 text-sky-200'
                                                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-white'
                                            }`}
                                        >
                                            <span className="truncate">{c.label}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        );
                    })}
                    </React.Fragment>))}
                </div>
            </div>
            )}

            {showCanvas && (
            <div className="relative flex-1 min-w-0 flex flex-col gap-2 p-4 bg-[var(--bg-secondary)]">
                <button data-editor-canvas-button className="absolute bottom-2 left-2 z-30 rounded bg-sky-900 px-3 py-2 text-sm text-white" onClick={()=>setShowPlaySample(true)}>{t('f06.sample.open','Layout sample · Try in play')}</button>
                {showPlaySample && <UIPlaySample project={project} onClose={()=>setShowPlaySample(false)} preview={{ backgroundId: previewBackgroundAsset(project, previewChoice)?.id ?? null, characterId: previewChoice.character || null, speakerId: previewChoice.speaker || null }} />}
                {isMultiWindowSupported() && !isManagerWindow() && (
                    <button data-editor-canvas-button
                        onClick={() => openManagerWindow('canvas')}
                        title={t('inGameUi.popOutCanvas', 'Open the canvas in its own window')}
                        className="absolute top-2 right-2 z-30 w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-black/40 hover:bg-black/60 border border-[var(--border-subtle)] transition-all"
                    >
                        ⧉
                    </button>
                )}
                <div className="pr-8"><PreviewOverBar project={project} value={previewChoice} onChange={setPreviewChoice} /></div>
                <div className="flex-1 min-h-0 flex items-center justify-center">
                <div
                    ref={stageRef} data-vn-surface
                    className="relative overflow-hidden rounded-md shadow-lg"
                    style={{
                        ...stageBg,
                        aspectRatio: `${gameW} / ${gameH}`,
                        maxWidth: '100%',
                        maxHeight: '100%',
                        width: '100%',
                        '--font-scale': stageSize.width > 0 ? stageSize.width / gameW : 1,
                    } as React.CSSProperties}
                >
                    {previewCharacter && (
                        <div className="absolute pointer-events-none" style={{ left: '30%', width: '40%', bottom: 0, height: '92%', zIndex: 0 }} data-preview-character>
                            <CharacterComposite character={previewCharacter as any} bottom resolveUrl={url => resolveFieldUrl(project.id, url) || url}
                                selection={layerId => (Object.values((previewCharacter as any).expressions || {})[0] as any)?.layerConfiguration?.[layerId]} />
                        </div>
                    )}
                    {showSnapGuides && <SnapGuideOverlay gridSize={5} />}
                    <CanvasSnapGuides guides={inGameSnapGuides} />
                    <CanvasEdgeFrame />
                    <button data-editor-canvas-button
                        aria-pressed={snapEnabled}
                        onMouseDown={e => e.stopPropagation()}
                        onClick={(e) => { e.stopPropagation(); setSnapEnabled(s => !s); }}
                        title={t('inGameUi.snapTip', 'Smart snapping to edges, centers & other elements. Hold Alt while dragging to place freely.')}
                        className="absolute top-2 left-2 z-30 px-2 py-1 rounded text-xs font-medium"
                    >
                        {t('inGameUi.snap', 'Snap')}
                    </button>

                    {selectedElement === 'inputBox' && resolveInputChrome(project, ui).backdropStyle && <div className="absolute inset-0 pointer-events-none" style={resolveInputChrome(project, ui).backdropStyle} />}
                    {((selectedElement === 'quickMenu' && ui.quickMenuPosition !== 'hidden') || selectedElement === 'nameBox') && (
                        <div
                            className="absolute pointer-events-none"
                            style={{
                                left: `${dialogueRect.x}%`, top: `${dialogueRect.y}%`,
                                width: `${dialogueRect.width}%`, height: `${dialogueRect.height}%`,
                                opacity: 0.5, zIndex: 0,
                            }}
                        >
                            <DialogueBoxPreview ui={ui} project={project} />
                        </div>
                    )}

                    {quickMenuIndependent && quickMenuButtonRects.map(b => {
                        const lbl = b.isCustom ? b.label : quickMenuLabel(b.cfg, t('inGameUi.qmLabels.'+b.key));
                        return (
                        <ResizableDraggable
                            key={b.key}
                            x={b.rect.x} y={b.rect.y}
                            width={b.rect.width} height={b.rect.height}
                            anchorX={0} anchorY={0}
                            parentSize={stageSize}
                            isSelected={true}
                            onSelect={e => { e.stopPropagation(); }}
                            onUpdate={u => handleDragQuickMenuButton(b.key, b.isCustom, u)}
                            snapGrid={1}
                            snapEnabled={snapEnabled}
                            siblings={quickMenuButtonRects.filter(o => o.key !== b.key).map(o => ({ x: o.rect.x, y: o.rect.y, width: o.rect.width, height: o.rect.height }))}
                            onGuides={setInGameSnapGuides}
                            label={lbl}
                        >
                            <QuickMenuButtonPreview ui={ui} project={project} label={lbl}
                                btnKey={b.isCustom ? undefined : (b.key as QuickMenuButtonKey)}
                                cfg={b.isCustom ? b.cfg : undefined} />
                        </ResizableDraggable>
                        );
                    })}


                    {choiceFreeIndependent && choiceSlotRects.map(slot => (
                        <ResizableDraggable
                            key={`choice-slot-${slot.index}`}
                            x={slot.rect.x} y={slot.rect.y}
                            width={slot.rect.width} height={slot.rect.height}
                            anchorX={0} anchorY={0}
                            parentSize={stageSize}
                            isSelected={true}
                            onSelect={e => { e.stopPropagation(); }}
                            onUpdate={u => handleDragChoiceSlot(slot.index, u)}
                            snapGrid={1}
                            snapEnabled={snapEnabled}
                            siblings={choiceSlotRects.filter(o => o.index !== slot.index).map(o => o.rect)}
                            onGuides={setInGameSnapGuides}
                            label={`${t('inGameUi.choiceSlot', 'Choice')} ${slot.index + 1}`}
                        >
                            <SingleChoiceButton project={project} projectUI={ui}
                                option={{ id: `slot-${slot.index}`, text: `${t('inGameUi.sampleChoice')} ${slot.index + 1}`, actions: [] } as any} />
                        </ResizableDraggable>
                    ))}

                    {activeEl && !quickMenuIndependent && !phoneButtonsIndependent && !choiceFreeIndependent && !(selectedElement === 'phone' && phonePreviewView !== 'phone') && (
                        <ResizableDraggable
                            x={activeEl.rect.x} y={activeEl.rect.y}
                            width={activeEl.rect.width} height={activeEl.rect.height}
                            anchorX={0} anchorY={0}
                            parentSize={stageSize}
                            isSelected={true}
                            onSelect={e => { e.stopPropagation(); }}
                            onUpdate={activeEl.handler}
                            snapGrid={1}
                            snapEnabled={snapEnabled}
                            siblings={inGameSiblings}
                            onGuides={setInGameSnapGuides}
                            label={selectedElement ? t('inGameUi.'+selectedElement) : undefined}
                        >
                            {activeEl.preview}
                        </ResizableDraggable>
                    )}

                    {dialogueTextSeparate && selectedElement === 'dialogueBox' && (
                        <ResizableDraggable
                            key="dialogue-text-area"
                            x={dialogueTextRect.x} y={dialogueTextRect.y}
                            width={dialogueTextRect.width} height={dialogueTextRect.height}
                            anchorX={0} anchorY={0}
                            parentSize={stageSize}
                            isSelected={true}
                            onSelect={e => { e.stopPropagation(); }}
                            onUpdate={handleDragDialogueText}
                            snapGrid={1}
                            snapEnabled={snapEnabled}
                            siblings={[dialogueRect]}
                            onGuides={setInGameSnapGuides}
                            label={t('inGameUi.dialogueTextArea', 'Text area')}
                        >
                            <DialogueTextPreview ui={ui} />
                        </ResizableDraggable>
                    )}

                    {selectedElement === 'phone' && (
                        <>
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex gap-1 bg-[var(--bg-tertiary)] border border-[var(--border-default)] backdrop-blur-sm rounded-lg p-1 pointer-events-auto shadow-xl">
                                <PhonePlaySample project={project}/>
                                {([['phone', t('hc.phone', 'Phone')], ['contacts', t('hc.contacts', 'Contacts')], ['notification', t('hc.banner', 'Banner')], ['badge', t('hc.badge', 'Badge')], ['call', t('hc.call', 'Call')]] as [typeof phonePreviewView, string][]).map(([v, lbl]) => (
                                    <button data-editor-canvas-button aria-pressed={phonePreviewView === v} key={v} onClick={() => setPhonePreviewView(v)}
                                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${phonePreviewView === v ? 'bg-[var(--accent-lavender)] text-white shadow' : 'text-[var(--text-primary)] hover:bg-white/10'}`}>
                                        {lbl}
                                    </button>
                                ))}
                            </div>
                            {phoneButtonsIndependent && (
                                <ResizableDraggable
                                    x={phoneRect.x} y={phoneRect.y} width={phoneRect.width} height={phoneRect.height}
                                    anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                    onSelect={e => e.stopPropagation()} onUpdate={handleDragPhone}
                                    snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.phone', 'Phone')}>
                                    <PhonePreview ui={ui} project={project} hideFreeButtons onMeasureInner={measurePhoneInner} />
                                </ResizableDraggable>
                            )}
                            {phoneButtonsIndependent && phoneButtonRects.map(b => {
                                const cfg = (ui.phoneButtons || []).find(x => x.id === b.id);
                                const ci = cfg?.iconImage?.id ? ((project.images as any)[cfg.iconImage.id]?.imageUrl || (project.backgrounds as any)[cfg.iconImage.id]?.imageUrl) : null;
                                return (
                                <ResizableDraggable key={b.id}
                                    x={b.rect.x} y={b.rect.y} width={b.rect.width} height={b.rect.height}
                                    anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                    onSelect={e => e.stopPropagation()} onUpdate={u => handleDragPhoneButton(b.id, u)}
                                    snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides}
                                    siblings={phoneButtonRects.filter(o => o.id !== b.id).map(o => ({ x: o.rect.x, y: o.rect.y, width: o.rect.width, height: o.rect.height }))}
                                    label={b.label || t('hc.app', 'App')}>
                                    <div data-vn-phone-button={b.id} style={{ width: '100%', height: '100%', containerType: 'size', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1cqmin', color: ui.phoneButtonIconColor || '#cbd5e1' } as React.CSSProperties}>
                                        {ci ? <img src={ci} alt="" style={{ width: '82cqmin', height: '82cqmin', objectFit: 'contain' }} /> : <span style={{ fontSize: '74cqmin', lineHeight: 1 }}>{(cfg?.builtinIcon && PHONE_GLYPHS[cfg.builtinIcon]) || '●'}</span>}
                                        {cfg?.label && <span style={{ fontSize: '18cqmin', lineHeight: 1, whiteSpace: 'nowrap' }}>{cfg.label}</span>}
                                    </div>
                                </ResizableDraggable>
                                );
                            })}
                            {phonePreviewView === 'notification' && (
                                <ResizableDraggable
                                    x={ui.phoneNotifX ?? 20} y={ui.phoneNotifY ?? 4} width={60} height={12}
                                    anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                    onSelect={e => e.stopPropagation()} onUpdate={u => handleDragBanner(u)}
                                    snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.banner', 'Banner')}>
                                    <PhoneBannerPreview ui={ui} project={project} fill />
                                </ResizableDraggable>
                            )}
                            {phonePreviewView === 'badge' && (
                                <ResizableDraggable
                                    x={ui.phoneBadgeX ?? 95} y={ui.phoneBadgeY ?? 4}
                                    width={((ui.phoneBadgeSize ?? 16) / gameH) * 100} height={((ui.phoneBadgeSize ?? 16) / gameH) * 100}
                                    anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                    onSelect={e => e.stopPropagation()} onUpdate={u => handleDragBadge(u)}
                                    snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.badge', 'Badge')}>
                                    <PhoneBadgePreview ui={ui} fill />
                                </ResizableDraggable>
                            )}
                            {phonePreviewView === 'call' && (() => {
                                const callSample = (Object.values(project.characters) as any[])[0];
                                const callSamplePic = callSample ? characterThumbnail(callSample)?.imageUrl : undefined;
                                const callShape = ui.phoneCallPortraitShape || 'circle';
                                const portW = ui.phoneCallPortraitSize ?? 22;
                                return (<>
                                    <div className="absolute inset-0" style={{ zIndex: 0 }}><PhoneCallPreview ui={ui} project={project} hidePortrait /></div>
                                    <ResizableDraggable
                                        x={ui.phoneCallPortraitX ?? 50} y={ui.phoneCallPortraitY ?? 18}
                                        width={portW} height={portW * (gameW / gameH)}
                                        anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                        onSelect={e => e.stopPropagation()} onUpdate={u => handleDragCallPortrait(u)}
                                        snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.callerPortrait', 'Caller portrait')}>
                                        <div style={{ width: '100%', height: '100%', borderRadius: callShape === 'circle' ? '9999px' : '16px', overflow: 'hidden', background: 'rgba(255,255,255,0.06)' }}>
                                            {callSamplePic && <img src={callSamplePic} alt="" style={{ width: '100%', height: '100%', objectFit: ui.phoneCallPortraitFit || 'cover', objectPosition: ui.phoneCallPortraitPosition || 'center' }} />}
                                        </div>
                                    </ResizableDraggable>
                                </>);
                            })()}
                            {phonePreviewView === 'contacts' && (() => {
                                const region = ui.phoneContactsRegion || { x: 6, y: 16, width: 88, height: 78 };
                                const regionRect = {
                                    x: phoneRect.x + (region.x / 100) * phoneRect.width,
                                    y: phoneRect.y + (region.y / 100) * phoneRect.height,
                                    width: (region.width / 100) * phoneRect.width,
                                    height: (region.height / 100) * phoneRect.height,
                                };
                                return (<>
                                    <ResizableDraggable
                                        x={phoneRect.x} y={phoneRect.y} width={phoneRect.width} height={phoneRect.height}
                                        anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                        onSelect={e => e.stopPropagation()} onUpdate={handleDragPhone}
                                        snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.phone', 'Phone')}>
                                        <PhonePreview ui={ui} project={project} view="contacts" />
                                    </ResizableDraggable>
                                    <ResizableDraggable
                                        x={regionRect.x} y={regionRect.y} width={regionRect.width} height={regionRect.height}
                                        anchorX={0} anchorY={0} parentSize={stageSize} isSelected={true}
                                        onSelect={e => e.stopPropagation()} onUpdate={handleDragContactsRegion}
                                        snapGrid={1} snapEnabled={snapEnabled} onGuides={setInGameSnapGuides} label={t('hc.contactsList', 'Contacts list')}>
                                        <div style={{ width: '100%', height: '100%', border: '1px dashed rgba(124,131,253,0.7)', borderRadius: 8, background: 'rgba(124,131,253,0.08)' }} />
                                    </ResizableDraggable>
                                </>);
                            })()}
                        </>
                    )}

                    {selectedElement === 'confirmDialogs' && (
                        <>
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 flex gap-1 bg-[var(--bg-tertiary)] border border-[var(--border-default)] backdrop-blur-sm rounded-lg p-1 pointer-events-auto shadow-xl">
                                {CONFIRM_VARIANTS.map(v => (
                                    <button data-editor-canvas-button aria-pressed={confirmPreviewVariant === v} key={v} onClick={() => setConfirmPreviewVariant(v)}
                                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${confirmPreviewVariant === v ? 'bg-[var(--accent-lavender)] text-white shadow' : 'text-[var(--text-primary)] hover:bg-white/10'}`}>
                                        {confirmVariantLabel(v, t)}
                                    </button>
                                ))}
                            </div>
                            {confirmIndependent ? (
                                <>
                                    <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: confirmEff.overlayColor ?? 'rgba(0,0,0,0.75)' }} />
                                    {([
                                        { which: 'boxRect' as const, rect: confirmEff.boxRect!, part: 'box' as const, label: t('inGameUi.confirmBoxLabel', 'Dialog box') },
                                        { which: 'cancelRect' as const, rect: confirmEff.cancelRect, part: 'cancel' as const, label: t('inGameUi.cancelButton') },
                                        { which: 'confirmRect' as const, rect: confirmEff.confirmRect, part: 'confirm' as const, label: t('inGameUi.confirmButton') },
                                    ]).filter(d => d.rect).map(d => (
                                        <ResizableDraggable
                                            key={d.which}
                                            x={d.rect!.x} y={d.rect!.y}
                                            width={d.rect!.width} height={d.rect!.height}
                                            anchorX={0} anchorY={0}
                                            parentSize={stageSize}
                                            isSelected={true}
                                            onSelect={e => { e.stopPropagation(); }}
                                            onUpdate={u => handleDragConfirmRect(d.which, u)}
                                            snapGrid={1}
                                            snapEnabled={snapEnabled}
                                            siblings={([confirmEff.boxRect, confirmEff.cancelRect, confirmEff.confirmRect].filter(Boolean) as Array<{x:number;y:number;width:number;height:number}>).filter(r => r !== d.rect).map(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }))}
                                            onGuides={setInGameSnapGuides}
                                            label={d.label}
                                        >
                                            <ConfirmFreePart ui={ui} project={project} variant={confirmPreviewVariant} part={d.part} />
                                        </ResizableDraggable>
                                    ))}
                                </>
                            ) : (
                                <>
                                    <ConfirmDialogPreview ui={ui} project={project} variant={confirmPreviewVariant} onMeasureBox={noteConfirmBox} />
                                    {confirmBoxCanvasRect && (
                                        <ResizableDraggable
                                            x={confirmBoxCanvasRect.x} y={confirmBoxCanvasRect.y}
                                            width={confirmBoxCanvasRect.width} height={confirmBoxCanvasRect.height}
                                            anchorX={0} anchorY={0}
                                            parentSize={stageSize}
                                            isSelected={true}
                                            onSelect={e => { e.stopPropagation(); }}
                                            onUpdate={handleResizeConfirmAuto}
                                            snapGrid={1}
                                            snapEnabled={snapEnabled}
                                            onGuides={setInGameSnapGuides}
                                            label={t('inGameUi.confirmBoxLabel', 'Dialog box')}
                                        >
                                            <div className="w-full h-full" />
                                        </ResizableDraggable>
                                    )}
                                </>
                            )}
                        </>
                    )}

                    {selectedElement === 'textboxThemes' && (
                        selectedThemeId ? (
                            <>
                                <div className="absolute pointer-events-none" style={{ left: `${nameboxRect.x}%`, top: `${nameboxRect.y}%`, width: `${nameboxRect.width}%`, height: `${nameboxRect.height}%` }}>
                                    <NameBoxPreview ui={themedUi} project={project} speakerName={previewSpeakerName} />
                                </div>
                                <div className="absolute pointer-events-none" style={{ left: `${dialogueRect.x}%`, top: `${dialogueRect.y}%`, width: `${dialogueRect.width}%`, height: `${dialogueRect.height}%` }}>
                                    <DialogueBoxPreview ui={themedUi} project={project} />
                                </div>
                            </>
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <p className="text-sm text-white/30">{t('hc.selectOrCreateATheme', 'Select or create a theme in the panel →')}</p>
                            </div>
                        )
                    )}

                    {selectedElement === 'history' && (
                        <HistoryPreview ui={ui} project={project} />
                    )}

                    {selectedElement === 'sceneTransitions' && (
                        selectedTransitionId && project.customTransitions?.[selectedTransitionId] ? (
                            <>
                                <SceneTransitionCanvasPreview
                                    project={project}
                                    def={project.customTransitions[selectedTransitionId]}
                                    nonce={transitionPreviewNonce}
                                />
                                {transitionPreviewNonce === 0 && (
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <p className="text-sm text-white/50 bg-black/40 px-3 py-1.5 rounded">{t('inGameUi.transitionPreviewHint', 'Press “Preview on the canvas” in the panel →')}</p>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <p className="text-sm text-white/30">{t('inGameUi.transitionSelectHint', 'Select or create a transition in the panel →')}</p>
                            </div>
                        )
                    )}

                    {!activeEl && selectedElement !== 'confirmDialogs' && selectedElement !== 'textboxThemes' && selectedElement !== 'sceneTransitions' && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <p className="text-sm text-white/30">{selectedElement
                                ? t('inGameUi.nothingOnCanvas', '{{name}} has nothing to show here. Use the panel on the right.', { name: t('inGameUi.' + selectedElement) })
                                : t('inGameUi.selectFromSidebar')}</p>
                        </div>
                    )}
                </div>
                </div>
            </div>
            )}

            {showProperties && (
            <div className={`relative flex flex-col min-h-0 ${(!showTree && !showCanvas) ? 'flex-1 min-w-0' : 'w-72 flex-shrink-0 border-l border-[var(--border-subtle)]'} bg-[var(--bg-primary)]`}>
                {isMultiWindowSupported() && !isManagerWindow() && (
                    <button
                        onClick={() => openManagerWindow('inspector')}
                        title={t('inGameUi.popOutProperties', 'Open the properties in its own window')}
                        className="absolute top-2 right-2 z-30 w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-black/40 hover:bg-black/60 border border-[var(--border-subtle)] transition-all"
                    >
                        ⧉
                    </button>
                )}
                {selectedElement && DIALOGUE_FAMILY.includes(selectedElement) && <DialogueTabs active={currentDialogueTab} onChange={selectDialogueTab} />}
                <div className="flex-1 min-h-0 overflow-y-auto">
                {selectedElement === 'textboxThemes' ? (
                    <TextboxThemeManager project={project} selectedThemeId={selectedThemeId} onSelect={setSelectedThemeId} />
                ) : selectedElement === 'sceneTransitions' ? (
                    <SceneTransitionManager
                        project={project}
                        selectedId={selectedTransitionId}
                        onSelect={id => { setSelectedTransitionId(id); setTransitionPreviewNonce(0); }}
                        onPreview={() => setTransitionPreviewNonce(n => n + 1)}
                    />
                ) : selectedElement ? (
                    <InGameUIPropsEditor key={selectedElement} ui={ui} element={selectedElement} project={project} onUpdate={updateUI} confirmVariant={confirmPreviewVariant} onConfirmVariantChange={setConfirmPreviewVariant} dialogueTab={dialogueView} />
                ) : (
                    <div className="p-4 text-center text-[var(--text-secondary)] text-sm">
                        {t('hc.clickAnElementOnThe', 'Click an element on the sidebar to edit its properties')}
                    </div>
                )}
                </div>
            </div>
            )}
        </div>
    );
};

export default InGameUIEditor;
