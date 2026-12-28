import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import LookAroundRoom from '../ui/LookAroundRoom';
import { isEditorShortcutBlocked } from '../../utils/editorShortcuts';
import { sanitizeHtml } from '../../utils/sanitizeHtml';
import SystemMedia from '../ui/SystemMedia';
import { galleryUnlocked, orderedCatalog } from '../../utils/settingsRules';
import {useSystemGenerationReview} from '../useSystemGenerationReview';
import {screenElementVideoSettings} from '../../utils/screenMedia';
import {ScreenOverlayEffects} from '../live-preview/ScreenOverlayEffects';
import {normalizeOverlayEffects} from '../../types';
import {evaluateConditions as evaluateEffectConditions} from '../live-preview/systems/conditionEvaluator';
import {resolveVarNumber} from '../live-preview/systems/resolveVarNumber';
import CharacterComposite from '../ui/CharacterComposite';
import { clipGroupsForStack } from '../../features/character/clipping';
import {nativeFieldStyle, nativeControlFont, sliderStyle} from '../../utils/nativeControlStyle';
import {boundControlEquals} from '../../utils/runtimeRules';
import { projectTransaction } from '../../state/projectTransaction';
import type { VNVariable } from '../../features/variables/types';
import { useCanvasZoom } from '../../hooks/useCanvasZoom';
import CanvasZoomControls from '../ui/CanvasZoomControls';
import { frameDropShadow, frameFillStyle, PANEL_FILL, PANEL_FRAME } from '../../utils/boxFrame';
import { settingDefault, settingSliderRange } from '../../utils/gameSettingRanges';
import { panelInsertOrder, groupMembers, remapGroupIds } from '../../utils/screenArrange';
import SelectionToolbar from './SelectionToolbar';
import { overridesFromEdit, styleKindFor, styleUpdatesForElement } from '../../features/themes/styles';
import { flushSync } from 'react-dom';
import { SCREEN_TEMPLATES, screenTemplateActions, ScreenTemplateId } from '../../features/themes/screenTemplates';
import { copyMovementControls } from '../../features/player-controls/movementClipboard';
import { TouchControlsElement } from '../../features/player-controls/TouchControls';
import React, { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import { useTranslation, getI18n } from 'react-i18next';
import Panel from '../ui/Panel';
import TrimmedVideo from '../ui/TrimmedVideo';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { VNID } from '../../types';
import { VNProject, CGGalleryEntry, MusicGalleryEntry, ChapterEntry } from '../../types/project';
import { VNUIScreen, VNUIElement, UIElementType, UISettingsSliderElement, UISettingsToggleElement, UIButtonElement, UITextElement, UIImageElement, UISaveSlotGridElement, UICharacterPreviewElement, UITextInputElement, UIDropdownElement, UICheckboxElement, UIAssetCyclerElement, UICGGalleryElement, UIChapterSelectElement, UIMusicGalleryElement, UIInventoryGridElement, UIMeterElement, UICustomizerElement, UICustomElement } from '../../features/ui/types';
import { VNCharacter, VNCharacterLayer } from '../../features/character/types';
import { UIActionType } from '../../types/shared';
import { resolveBand } from '../../features/variables/bands';
import ResizableDraggable from './ResizableDraggable';
import CanvasSnapGuides from './CanvasSnapGuides';
import CanvasEdgeFrame from '../ui/CanvasEdgeFrame';
import ContentBoxEditor from './ContentBoxEditor';
import { SnapRect, SnapGuide, insetRect } from '../../utils/canvasSnap';
import { computeAlphaBounds } from '../../utils/alphaBounds';
import { createUIElement, createCustomUIElement } from '../../utils/uiElementFactory';
import { pluginManager } from '../../features/plugins/PluginManagerService';
import { useExtensionUIElementTypes } from '../ExtensionPanelsHost';
import { fontSettingsToStyle, extractTextGradientStyle, buildOrientationTransform, cssFontFamily } from '../../utils/styleUtils';
import { withFirstLetter } from '../../utils/firstLetter';
import { isSlotDesignActive, slotPartVisible, formatSlotText, SAMPLE_SLOT_SAVE, SAMPLE_SLOT_SCREENSHOT } from '../../utils/slotDesign';
import { assetArtForPose, characterBaseArtForPose, resolvePoseId } from '../../features/character/poseArt';
import { layerPick } from '../../features/character/baseLayer';
import { characterPreviewLook, startingValues } from '../../features/character-actions/previewLook';
import { layerOrderForPose, poseHiddenLayerIds, resolveLayerBox, normalizeLayerBox } from '../../features/character/layout';
import type { VNLayerBox } from '../../features/character/types';
import { GradientText } from '../ui/GradientText';
import { PlusIcon, SparklesIcon } from '../icons';
import CharacterCreatorWizard, { UnifiedWizardResult } from './CharacterCreatorWizard';
import CGGalleryWizard, { CGGalleryGeneratedConfig } from './CGGalleryWizard';
import MusicGalleryWizard, { MusicGalleryGeneratedConfig } from './MusicGalleryWizard';
import MusicGalleryPreview from './MusicGalleryPreview';
import SystemWizard from './SystemWizard';
import { applySystemWizardResult } from '../../features/systems/applySystem';
import { applyCharacterCreator, applyDressUp } from '../../features/systems/applyCharacterCreator';
import { HotSpotOverlay, InteractiveElementOverlay } from '../interactive-elements/InteractiveElementOverlays';
import { PolygonTraceOverlay } from '../interactive-elements/HotSpotDrawTools';
import { subscribeTrace, TraceTarget } from '../interactive-elements/hotspotTraceBus';
import { subscribeImageMapStudio } from './imageMapStudioBus';
import ImageMapStudio from './ImageMapStudio';
import { isHotSpotElement, isInteractiveElement } from '../../utils/interactiveElements';
import { resolveVideoTrim } from '../../utils/videoTrim';
import { authoredNumber } from '../../utils/renderingRules';
import { screenParallaxScale } from '../../utils/screenMedia';
import { screenBackgroundZ, screenElementZ, interactiveElementZ, hotSpotZ } from '../../features/screen/stacking';
import { useElementRadial } from './ElementRadialContext';

const SafeUIElementRenderer: React.FC<{ element: VNUIElement, project: VNProject }> = ({ element, project }) => {
    const { t } = useTranslation('ui');
    try {
        const startsHidden = !!element.startHidden;
        return (
            <div style={{ opacity: (element.opacity ?? 1) * (startsHidden ? 0.45 : 1), width: '100%', height: '100%', overflow: 'hidden' }}>
                <UIElementRenderer element={element} project={project} />
                {startsHidden && (
                    <div style={{ position: 'absolute', top: 2, left: 2, zIndex: 10, background: 'rgba(2,6,23,0.8)', color: '#fbbf24', fontSize: 9, lineHeight: '12px', padding: '1px 4px', borderRadius: 3, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
                        {t('menuEditor.startsHiddenBadge', '◌ hidden')}
                    </div>
                )}
            </div>
        );
    } catch (err) {
        console.error('Error rendering UI element:', element.id, err);
        return <div className="w-full h-full bg-red-500/20 text-red-300 text-xs p-1">{t('menuEditor.renderError')}</div>;
    }
};


const resolveInvItems = (inv: UIInventoryGridElement, project: VNProject): any[] => {
    const boundColl = inv.collectionId ? project.itemCollections?.[inv.collectionId] : undefined;
    const everything = () => (Object.values(project.items || {}) as any[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const allItems = !boundColl
        ? everything()
        : (boundColl.tracksOwnedItems && boundColl.entries.length === 0)
            ? everything()
            : boundColl.entries.map(e => project.items?.[e.itemId]).filter(Boolean) as any[];
    return inv.categoryFilter ? allItems.filter(it => it.category === inv.categoryFilter) : allItems;
};

const InvSlotInner: React.FC<{ inv: UIInventoryGridElement, project: VNProject, it: any }> = ({ inv, project, it }) => {
    const qtyCorner = { 'top-left': 'top-1 left-1', 'top-right': 'top-1 right-1', 'bottom-left': 'bottom-1 left-1', 'bottom-right': 'bottom-1 right-1' }[inv.quantityPosition || 'top-right'];
    const qtyStyle: React.CSSProperties = { backgroundColor: inv.quantityBgColor || 'rgba(0,0,0,0.7)', color: inv.quantityColor || '#ffffff', ...(inv.quantityFont ? fontSettingsToStyle(inv.quantityFont) : {}) };
    const btnMode = inv.slotButton ?? 'none';
    const btnLabel = inv.useButtonText || (btnMode === 'buy' ? 'Buy' : btnMode === 'sell' ? 'Sell' : 'Use');
    const btnArt = inv.useButtonImage?.id ? ((project.images[inv.useButtonImage.id] as any)?.imageUrl || (project.backgrounds[inv.useButtonImage.id] as any)?.imageUrl) : null;
    const url = it?.icon?.id ? ((project.images[it.icon.id] as any)?.imageUrl || (project.videos?.[it.icon.id] as any)?.videoUrl) : null;
    return <>
        {url ? <img src={url} alt="" className="w-full flex-1 min-h-0 object-contain" /> : <span className="flex-1 min-h-0" />}
        {it && inv.showQuantity !== false && <span className={`absolute ${qtyCorner} text-[10px] rounded px-1 leading-tight`} style={qtyStyle}>×2</span>}
        {it && inv.showNames !== false && <span className="truncate w-full text-center" style={{ ...(inv.nameFont ? fontSettingsToStyle(inv.nameFont) : {}) }}>{it.name}</span>}
        {it && btnMode !== 'none' && (
            <span className="mt-0.5 px-1.5 py-0.5 leading-tight" style={{
                borderRadius: `${inv.useButtonRadius ?? 6}px`,
                background: btnArt ? `center / cover no-repeat url(${btnArt})` : (inv.useButtonColor || '#0ea5e9'),
                color: inv.useButtonTextColor || '#ffffff', fontSize: '9px',
                ...(inv.useButtonFont ? fontSettingsToStyle(inv.useButtonFont) : {}),
            }}>{btnLabel}</span>
        )}
    </>;
};

const DesignedSlotPreview: React.FC<{ el: UISaveSlotGridElement, project: VNProject, slotNumber: number }> = ({ el, project, slotNumber }) => {
    const design = el.slotDesign!;
    const imgUrl = (id?: string | null) => id ? ((project.images[id] as any)?.imageUrl || (project.backgrounds?.[id] as any)?.imageUrl || null) : null;
    const bg = design.background;
    const bgImg = bg?.type === 'image' ? imgUrl(bg.assetId) : null;
    return (
        <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: bg?.type === 'color' ? bg.value : (el.slotBackgroundColor || '#1e293b') }}>
            {bgImg && <img src={bgImg} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
            {(design.parts || []).filter(p => slotPartVisible(p, true)).map(p => {
                const box: React.CSSProperties = { position: 'absolute', left: `${p.x}%`, top: `${p.y}%`, width: `${p.width}%`, height: `${p.height}%`, borderRadius: p.borderRadius, overflow: 'hidden' };
                if (p.partType === 'screenshot') return <img key={p.id} src={SAMPLE_SLOT_SCREENSHOT} alt="" style={{ ...box, objectFit: p.objectFit || 'cover' }} />;
                if (p.partType === 'image') { const u = imgUrl(p.asset?.id); return u ? <img key={p.id} src={u} alt="" style={{ ...box, objectFit: p.objectFit || 'contain' }} /> : null; }
                const fs = p.font ? fontSettingsToStyle(p.font) : { color: el.slotTextColor || '#e2e8f0', fontSize: 11 };
                const align = (fs as React.CSSProperties).textAlign;
                return <div key={p.id} style={{ ...box, ...fs, display: 'flex', alignItems: 'center', justifyContent: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start', whiteSpace: 'pre-wrap' }}>{formatSlotText(p.text || '', slotNumber, SAMPLE_SLOT_SAVE)}</div>;
            })}
        </div>
    );
};

const sortedChapterEntries = (project: VNProject): ChapterEntry[] =>
    (Object.values(project.chapters?.entries || {}) as ChapterEntry[])
        .sort((a, b) => ((a.order ?? 0) - (b.order ?? 0)) || (a.name || '').localeCompare(b.name || ''));

const ChapterSelectPreview: React.FC<{ element: UIChapterSelectElement, project: VNProject }> = ({ element, project }) => {
    const { t } = useTranslation('ui');
    const chapters = sortedChapterEntries(project);
    const nameStyle: React.CSSProperties = element.nameFont
        ? fontSettingsToStyle(element.nameFont) : { color: '#f1f5f9', fontSize: 14, fontWeight: 'bold' };
    const descStyle: React.CSSProperties = element.descriptionFont
        ? fontSettingsToStyle(element.descriptionFont) : { color: 'rgba(241,245,249,0.7)', fontSize: 11 };
    const lockedPlaceholderUrl = element.lockedPlaceholderAssetId
        ? (project.images[element.lockedPlaceholderAssetId]?.imageUrl || project.backgrounds[element.lockedPlaceholderAssetId]?.imageUrl || null) : null;
    return (
        <div className="w-full h-full overflow-hidden p-2 rounded"
            style={{ backgroundColor: element.hideBackgroundPanel ? 'transparent' : (element.backgroundColor || 'rgba(15, 23, 42, 0.9)') }}>
            {chapters.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-center text-xs text-slate-400 px-4">
                    {t('hc.addChaptersInSettings', 'Add chapters in Settings → Chapters')}
                </div>
            ) : (
                <div className="grid" style={{ gridTemplateColumns: `repeat(${element.columns || 3}, 1fr)`, gap: `${element.gap ?? 10}px` }}>
                    {chapters.map(entry => {
                        const unlocked = entry.availability === 'always' || !entry.availability;
                        const thumbUrl = unlocked
                            ? (entry.thumbnailAssetId ? (project.images[entry.thumbnailAssetId]?.imageUrl || project.backgrounds[entry.thumbnailAssetId]?.imageUrl || null) : null)
                            : lockedPlaceholderUrl;
                        return (
                            <div key={entry.id} className="relative overflow-hidden flex flex-col" style={{
                                borderRadius: `${element.cardBorderRadius ?? 8}px`,
                                backgroundColor: unlocked ? (element.cardColor || '#334155') : (element.lockedColor || '#1e293b'),
                                opacity: unlocked ? 1 : 0.75,
                            }}>
                                <div className="w-full flex items-center justify-center overflow-hidden" style={{ aspectRatio: '16/9', background: 'rgba(0,0,0,0.25)' }}>
                                    {thumbUrl
                                        ? <img src={thumbUrl} alt={entry.name} className="w-full h-full object-cover" draggable={false} />
                                        : <span className="text-2xl">{unlocked ? '📖' : '🔒'}</span>}
                                </div>
                                {element.showNames !== false && (
                                    <div className="px-2 py-1 truncate" style={nameStyle}>
                                        {unlocked ? entry.name : (element.lockedText || 'Locked')}
                                    </div>
                                )}
                                {element.showDescriptions !== false && unlocked && entry.description && (
                                    <div className="px-2 pb-1.5 overflow-hidden" style={{ ...descStyle, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as React.CSSProperties['WebkitBoxOrient'] }}>
                                        {entry.description}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const FreeSlotPreview: React.FC<{ element: UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | UIInventoryGridElement, index: number, ring: boolean, project: VNProject }> = ({ element, index, ring, project }) => {
    const ringShadow = ring ? '0 0 0 1px rgba(56,189,248,0.7)' : undefined;
    if (element.type === UIElementType.Inventory) {
        const el = element as UIInventoryGridElement;
        const it = resolveInvItems(el, project)[index];
        return (
            <div className="relative flex flex-col items-center justify-center text-[10px] text-white/80 p-1" style={{ width: '100%', height: '100%', backgroundColor: el.hideSlotBox ? 'transparent' : (el.slotColor || 'rgba(255,255,255,0.04)'), border: el.hideSlotBox ? 'none' : `2px solid ${el.slotBorderColor || '#4D3273'}`, borderRadius: el.slotBorderRadius ?? 8, overflow: 'hidden', boxShadow: ringShadow }}>
                {it
                    ? <InvSlotInner inv={el} project={project} it={it} />
                    : <span style={{ fontSize: 11, color: '#cbd5e1', ...(el.nameFont ? fontSettingsToStyle(el.nameFont) : {}) }}>Item {index + 1}</span>}
            </div>
        );
    }
    if (element.type === UIElementType.SaveSlotGrid) {
        const el = element as UISaveSlotGridElement;
        const slotBgColor = el.slotBackgroundColor || '#1e293b';
        const slotBorderColor = el.slotBorderColor || '#475569';
        const slotHeaderColor = el.slotHeaderColor || '#7dd3fc';
        const baseFont = fontSettingsToStyle(el.font);
        const emptyStyle = el.emptySlotFont
            ? fontSettingsToStyle(el.emptySlotFont)
            : { color: el.emptySlotTextColor || '#a0aec0', fontSize: baseFont.fontSize, fontFamily: cssFontFamily(baseFont.fontFamily) };
        if (isSlotDesignActive(el.slotDesign)) {
            return (
                <div style={{ width: '100%', height: '100%', border: `2px solid ${slotBorderColor}`, borderRadius: 8, overflow: 'hidden', boxShadow: ringShadow }}>
                    <DesignedSlotPreview el={el} project={project} slotNumber={index + 1} />
                </div>
            );
        }
        return (
            <div style={{ width: '100%', height: '100%', backgroundColor: slotBgColor, border: `2px solid ${slotBorderColor}`, borderRadius: 8, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: ringShadow }}>
                <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0 }}>
                    <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 8%' }}>
                        <span style={{ ...emptyStyle, textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{el.emptySlotText}</span>
                    </div>
                    {!el.hideSlotLabel && (
                        <div style={{ position: 'absolute', top: 4, left: 4, ...baseFont, color: slotHeaderColor, fontWeight: 'bold', textShadow: '0 2px 4px rgba(0,0,0,0.7)' }}>{((el as any).slotLabelText || 'Slot {slot}').split('{slot}').join(String(index + 1))}</div>
                    )}
                </div>
                {!el.hideInfoBar && <div style={{ flex: '0 0 auto', padding: '4px 8px 6px', backgroundColor: 'rgba(0,0,0,0.35)' }} />}
            </div>
        );
    }
    if (element.type === UIElementType.ChapterSelect) {
        const el = element as UIChapterSelectElement;
        const chapter = sortedChapterEntries(project)[index];
        return (
            <div style={{ width: '100%', height: '100%', borderRadius: el.cardBorderRadius ?? 8, backgroundColor: el.cardColor || '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: ringShadow }}>
                <span className="truncate px-1" style={{ fontSize: 11, color: '#cbd5e1', ...(el.nameFont ? fontSettingsToStyle(el.nameFont) : {}) }}>{chapter?.name || `Chapter ${index + 1}`}</span>
            </div>
        );
    }
    const el = element as UICGGalleryElement;
    return (
        <div style={{ width: '100%', height: '100%', border: `2px solid ${el.thumbnailBorderColor || '#4D3273'}`, borderRadius: el.thumbnailBorderRadius ?? 8, backgroundColor: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: ringShadow }}>
            <span style={{ fontSize: 11, color: '#cbd5e1' }}>CG {index + 1}</span>
        </div>
    );
};

const FreeSlotHandles: React.FC<{
    element: UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | UIInventoryGridElement;
    project: VNProject;
    parentSize: { width: number; height: number };
    isElementSelected: boolean;
    focusedSlot: string | null;
    onSelectSlot: (index: number, e: React.MouseEvent) => void;
    onUpdateSlot: (index: number, rect: { x: number; y: number; width: number; height: number }) => void;
    onContextMenu: (e: React.MouseEvent) => void;
    snapEnabled?: boolean;
    onGuides?: (g: SnapGuide[]) => void;
}> = ({ element, project, parentSize, isElementSelected, focusedSlot, onSelectSlot, onUpdateSlot, onContextMenu, snapEnabled, onGuides }) => {
    const isSave = element.type === UIElementType.SaveSlotGrid;
    const isInv = element.type === UIElementType.Inventory;
    const allRects = element.slotRects || [];
    const rects = isSave ? allRects.slice(0, (element as UISaveSlotGridElement).slotCount) : allRects;
    const layer = (element as { layer?: number }).layer ?? 0;
    return (
        <>
            {rects.map((rect, i) => {
                if (!rect) return null;
                const key = `${element.id}:${i}`;
                const focused = isElementSelected && focusedSlot === key;
                return (
                    <ResizableDraggable
                        key={key}
                        x={rect.x} y={rect.y} width={rect.width} height={rect.height}
                        anchorX={0} anchorY={0}
                        parentSize={parentSize}
                        isSelected={focused}
                        onSelect={(e) => onSelectSlot(i, e)}
                        onUpdate={(u) => onUpdateSlot(i, u)}
                        onContextMenu={onContextMenu}
                        zIndex={layer}
                        snapGrid={1}
                        snapEnabled={snapEnabled}
                        siblings={rects.filter((_, j) => j !== i).filter(Boolean).map(r => ({ x: r!.x, y: r!.y, width: r!.width, height: r!.height }))}
                        onGuides={onGuides}
                        label={isSave ? `Slot ${i + 1}` : isInv ? `Item ${i + 1}` : element.type === UIElementType.ChapterSelect ? `Chapter ${i + 1}` : `CG ${i + 1}`}
                    >
                        <FreeSlotPreview element={element} index={i} ring={isElementSelected && !focused} project={project} />
                    </ResizableDraggable>
                );
            })}
        </>
    );
};

const InventoryPreview: React.FC<{ inv: UIInventoryGridElement, project: VNProject }> = ({ inv, project }) => {
    const invCols = inv.columns || 4;
    const colGap = inv.columnGap ?? inv.gap ?? 8;
    const rowGap = inv.rowGap ?? inv.gap ?? 8;
    const invItems = resolveInvItems(inv, project);

    const containerRef = useRef<HTMLDivElement>(null);
    const [autoRows, setAutoRows] = useState(0);
    useLayoutEffect(() => {
        if (inv.rows && inv.rows > 0) { setAutoRows(0); return; }
        const node = containerRef.current;
        if (!node) return;
        const compute = () => {
            const cs = window.getComputedStyle(node);
            const availW = node.clientWidth - parseFloat(cs.paddingLeft || '0') - parseFloat(cs.paddingRight || '0');
            const availH = node.clientHeight - parseFloat(cs.paddingTop || '0') - parseFloat(cs.paddingBottom || '0');
            if (availW <= 0 || availH <= 0) return;
            const slotW = (availW - colGap * (invCols - 1)) / invCols;
            if (slotW <= 0) return;
            setAutoRows(Math.max(1, Math.floor((availH + rowGap) / (slotW + rowGap))));
        };
        compute();
        const ro = new ResizeObserver(compute);
        ro.observe(node);
        return () => ro.disconnect();
    }, [inv.rows, invCols, colGap, rowGap]);

    const minRows = (inv.rows && inv.rows > 0) ? inv.rows : Math.max(autoRows, 1);
    const slots = Math.max(invItems.length, invCols * minRows);
    const square = inv.squareSlots !== false;
    const hideBox = inv.hideSlotBox === true;
    return <div ref={containerRef} className="w-full h-full overflow-hidden rounded p-2" style={{ backgroundColor: inv.hideBackgroundPanel ? 'transparent' : (inv.backgroundColor || 'rgba(15, 23, 42, 0.9)') }}>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${invCols}, 1fr)`, columnGap: `${colGap}px`, rowGap: `${rowGap}px` }}>
            {Array.from({ length: slots }).map((_, i) => {
                const it = invItems[i];
                return <div key={i} className="relative flex flex-col items-center justify-center text-[10px] text-white/80 p-1" style={{
                    backgroundColor: hideBox ? 'transparent' : (inv.slotColor || 'rgba(255,255,255,0.04)'),
                    borderRadius: `${inv.slotBorderRadius ?? 8}px`,
                    border: hideBox ? 'none' : `1px solid ${inv.slotBorderColor || '#4D3273'}`,
                    ...(square ? { aspectRatio: '1 / 1' } : {}), overflow: 'hidden',
                }}>
                    <InvSlotInner inv={inv} project={project} it={it} />
                </div>;
            })}
        </div>
    </div>;
};

const CustomizerSprite: React.FC<{ cz: UICustomizerElement, project: VNProject, bottom?: boolean }> = ({ cz, project, bottom }) => {
    const czChar = cz.characterId ? project.characters[cz.characterId] : null;
    if (!czChar) return null;
    const czFallback = (cz.expressionId && czChar.expressions[cz.expressionId]) || Object.values(czChar.expressions)[0];
    const czPoseId = resolvePoseId(czChar, (cz as any).poseId);
    const imgs: string[] = []; const vids: string[] = []; let hasVid = false;
    const imgBoxes: Array<VNLayerBox | null> = []; const vidBoxes: Array<VNLayerBox | null> = [];
    const imgLayerIds: Array<string | null> = [];
    const czBase = characterBaseArtForPose(czChar, czPoseId);
    if (czBase.videoUrl) { vids.push(czBase.videoUrl); vidBoxes.push(null); hasVid = true; }
    else if (czBase.imageUrl) { imgs.push(czBase.imageUrl); imgBoxes.push(null); imgLayerIds.push(null); }
    const czHidden = poseHiddenLayerIds(czChar, czPoseId);
    layerOrderForPose(czChar, czPoseId).forEach((layer: any) => {
        const layerId = layer.id;
        if (czHidden.has(layerId)) return;
        const cat = (cz.categories || []).find(c => c.layerId === layerId);
        let assetId: string | null = null;
        if (cat) assetId = String((project.variables[cat.variableId]?.defaultValue ?? '') || '') || null;
        if (!assetId) assetId = layerPick(layer, czFallback?.layerConfiguration ?? {}) || null;
        const asset = assetId ? layer.assets[assetId] : null;
        const art = asset ? assetArtForPose(asset, czPoseId) : null;
        const pieceBox = asset ? (normalizeLayerBox(resolveLayerBox(layer, asset, czPoseId)) ?? null) : null;
        if (art?.videoUrl) { vids.push(art.videoUrl); vidBoxes.push(pieceBox); hasVid = true; }
        else if (art?.imageUrl) { imgs.push(art.imageUrl); imgBoxes.push(pieceBox); imgLayerIds.push(layerId); }
    });
    const op = bottom ? 'bottom' : 'center';
    const imgClips = clipGroupsForStack(czChar, imgs.map((url, i) => ({ layerId: imgLayerIds[i], url, box: imgBoxes[i] })));
    return <div className="relative w-full h-full">
        {<CharacterComposite character={czChar} poseId={czPoseId} bottom={bottom} selection={id=>{const category=cz.categories?.find(c=>c.layerId===id);return (category ? String(project.variables[category.variableId]?.defaultValue ?? '') : '') || czFallback?.layerConfiguration[id];}} />}
    </div>;
};

const CustomizerPickers: React.FC<{ cz: UICustomizerElement, project: VNProject }> = ({ cz, project }) => {
    const { t } = useTranslation('ui');
    const czChar = cz.characterId ? project.characters[cz.characterId] : null;
    if (!czChar) return null;
    const czFallback = (cz.expressionId && czChar.expressions[cz.expressionId]) || Object.values(czChar.expressions)[0];
    const czSwatchSize = cz.swatchSize ?? 48;
    const czSwatchGap = cz.swatchGap ?? 6;
    const czSel = cz.selectedColor || '#8a2be2';
    const czArrowColor = cz.arrowColor || '#ffffff';
    const czArrowSize = cz.arrowSize ?? 28;
    const czButtonColor = cz.buttonColor || 'rgba(255,255,255,0.12)';
    const czButtonText = cz.buttonTextColor || '#ffffff';
    const czUiImg = (a?: { id: string } | null) => a ? ((project.images[a.id] as any)?.imageUrl || (project.backgrounds[a.id] as any)?.imageUrl || null) : null;
    const czArrowUrl = czUiImg(cz.arrowImage);
    const czAssetUrl = (a: any) => a?.imageUrl || a?.videoUrl || null;
    const czRenderPicker = (cat: any, cur: string, assets: any[]) => {
        const pstyle = cat.pickerStyle || 'swatches';
        if (pstyle === 'arrows') {
            const curAsset = assets.find(a => a.id === cur) || assets[0];
            const cu = curAsset ? czAssetUrl(curAsset) : null;
            const arrow = (flip: boolean) => czArrowUrl
                ? <img src={czArrowUrl} alt="" style={{ width: czArrowSize, height: czArrowSize, objectFit: 'contain', transform: flip ? 'scaleX(-1)' : undefined }} />
                : <span style={{ fontSize: czArrowSize, lineHeight: 1, color: czArrowColor }}>{flip ? '◀' : '▶'}</span>;
            return <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {arrow(true)}
                <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
                    {cu && <div style={{ width: czSwatchSize, height: czSwatchSize, margin: '0 auto' }}><img src={cu} alt="" className="w-full h-full object-contain" /></div>}
                    <div className="text-[10px] text-white/80 truncate">{curAsset?.name || ''}</div>
                </div>
                {arrow(false)}
            </div>;
        }
        if (pstyle === 'dropdown') {
            const curAsset = assets.find(a => a.id === cur) || assets[0];
            return <div style={{ width: '100%', padding: '4px 6px', borderRadius: 6, background: 'rgba(0,0,0,0.35)', color: czButtonText, border: `1px solid ${cz.borderColor || 'rgba(255,255,255,0.2)'}`, fontSize: 11 }} className="flex items-center justify-between"><span className="truncate">{curAsset?.name || ''}</span><span>▾</span></div>;
        }
        if (pstyle === 'buttons') {
            return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {assets.map(a => <span key={a.id} style={{ fontSize: 10, padding: '3px 8px', borderRadius: 6, background: cur === a.id ? czSel : czButtonColor, color: czButtonText }}>{a.name}</span>)}
            </div>;
        }
        return <div style={{ display: 'flex', flexWrap: 'wrap', gap: czSwatchGap }}>
            {assets.map(asset => {
                const meta = cz.optionMeta?.[asset.id];
                const swUrl = meta?.swatchImage ? czUiImg(meta.swatchImage) : null;
                return (
                    <div key={asset.id} title={asset.name} style={{ position: 'relative', width: czSwatchSize, height: czSwatchSize, flexShrink: 0, borderRadius: 6, overflow: 'hidden', background: 'rgba(0,0,0,0.3)', boxShadow: cur === asset.id ? `0 0 0 3px ${czSel}` : 'inset 0 0 0 1px rgba(255,255,255,0.15)' }}>
                        {swUrl ? <img src={swUrl} alt="" className="w-full h-full object-contain" /> : asset.imageUrl ? <img src={asset.imageUrl} alt="" className="w-full h-full object-contain" /> : asset.videoUrl ? <video src={asset.videoUrl} muted className="w-full h-full object-contain" /> : <div className="w-full h-full" />}
                        {meta?.conditions?.length ? <span style={{ position: 'absolute', top: 1, right: 2, fontSize: 9 }}>🔒</span> : null}
                    </div>
                );
            })}
        </div>;
    };
    return (
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, width: '100%', height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: 6 }}>
            {(cz.categories || []).map(cat => {
                const layer = czChar.layers[cat.layerId];
                if (!layer) return null;
                let cur = String((project.variables[cat.variableId]?.defaultValue ?? '') || '');
                if (!cur && czFallback) cur = czFallback.layerConfiguration[cat.layerId] || '';
                const assets = Object.values(layer.assets) as any[];
                return (
                    <div key={cat.layerId}>
                        {cz.showLabels !== false && <div className="text-[10px] text-white/80 mb-1 truncate">{cat.label || layer.name}</div>}
                        {czRenderPicker(cat, cur, assets)}
                    </div>
                );
            })}
            {(cz.categories || []).length === 0 && <div className="text-[10px] text-white/50">{t('hc.noCategoriesYetSetThem', 'No categories yet — set them up in the Customizer\'s properties.')}</div>}
            {(cz.showRandomize || cz.showReset) && (cz.categories || []).length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                    {cz.showRandomize && <span style={{ fontSize: 10, padding: '4px 12px', borderRadius: 6, background: czButtonColor, color: czButtonText }}>{cz.randomizeLabel || 'Randomize'}</span>}
                    {cz.showReset && <span style={{ fontSize: 10, padding: '4px 12px', borderRadius: 6, background: czButtonColor, color: czButtonText }}>{cz.resetLabel || 'Reset'}</span>}
                </div>
            )}
        </div>
    );
};

const UIElementRenderer: React.FC<{ element: VNUIElement, project: VNProject }> = ({ element, project }) => {
    const { t } = useTranslation('ui');
    if (!element) {
        return <div className="w-full h-full bg-yellow-500/20">{t('menuEditor.noElement')}</div>;
    }

    switch (element.type) {
        case UIElementType.Button: {
            const btn = element as UIButtonElement;
            const buttonBg = btn.backgroundColor || '#4D3273';
            const btnImageUrl = btn.image ? (
                btn.image.type === 'video'
                    ? (project.videos[btn.image.id]?.videoUrl || (project.backgrounds[btn.image.id] as any)?.videoUrl || (project.images[btn.image.id] as any)?.videoUrl)
                    : project.images[btn.image.id]?.imageUrl || project.backgrounds[btn.image.id]?.imageUrl
            ) : null;
            const btnAlignClass = { left: 'justify-start', center: 'justify-center', right: 'justify-end' }[btn.font?.align || 'center'];
            const btnRadius = btn.borderRadius != null ? `calc(var(--font-scale, 1) * ${btn.borderRadius}px)` : undefined;
            const btnEdge = frameFillStyle(btn.frame, { radius: false });
            const btnShadow = frameDropShadow(btn.frame);
            if (btn.fitToContent && btnImageUrl) {
                return <div className="w-full h-full flex items-center justify-center overflow-hidden" style={{ pointerEvents: 'none', filter: btnShadow }}>
                    <img src={btnImageUrl} alt="" style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain', display: 'block', borderRadius: btnRadius, ...btnEdge }} />
                    {btn.text && <GradientText className="absolute" style={{...fontSettingsToStyle(btn.font), ...(extractTextGradientStyle(btn.font) || {})}}>{btn.text}</GradientText>}
                </div>;
            }
            const btnInvisible = !btnImageUrl && /^(transparent|rgba\([^)]*,\s*0(?:\.0+)?\s*\)|#(?:[0-9a-f]{3}0|[0-9a-f]{6}00))$/i.test(buttonBg.trim());
            return <div
                className={`w-full h-full rounded flex items-center ${btnAlignClass} relative overflow-hidden${btnInvisible ? ' outline outline-1 outline-dashed outline-white/25 -outline-offset-1' : ''}`}
                style={{ pointerEvents: 'none', paddingLeft: `${btn.paddingX ?? 0}%`, paddingRight: `${btn.paddingX ?? 0}%`, boxSizing: 'border-box', borderRadius: btnRadius, filter: btnShadow }}
            >
                {btnImageUrl ? (
                    <img src={btnImageUrl} alt="" className="absolute inset-0 w-full h-full object-fill" style={{ borderRadius: btnRadius, ...btnEdge }} />
                ) : (
                    <div className="absolute inset-0 w-full h-full rounded" style={{ backgroundColor: buttonBg, borderRadius: btnRadius, ...btnEdge }} />
                )}
                <GradientText className="relative z-10" style={{...fontSettingsToStyle(btn.font), ...(extractTextGradientStyle(btn.font) || {})}}>{btn.text}</GradientText>
            </div>;
        }
        case UIElementType.PlayerControls: return <TouchControlsElement element={element} preview language={getI18n()?.language} />;
        case UIElementType.Text: {
            const txt = element as UITextElement;
            const effectiveAlign = txt.textAlign || txt.font?.align || 'center';
            const hAlignClass = { left: 'justify-start', center: 'justify-center', right: 'justify-end' }[effectiveAlign];
            const vAlignClass = { top: 'items-start', middle: 'items-center', bottom: 'items-end' }[txt.verticalAlign || 'middle'];

            const txtStyle: React.CSSProperties = { ...fontSettingsToStyle(txt.font), textAlign: effectiveAlign, whiteSpace: 'pre-line' };

            if (txt.scroll && txt.scroll.mode !== 'clip') {
                return <div className="w-full h-full p-1 relative" style={{ ...txtStyle, overflow: 'hidden' }}>
                    <div><GradientText style={extractTextGradientStyle(txt.font)}>{withFirstLetter(txt.text, txt.firstLetter, txt.font?.family)}</GradientText></div>
                    <span className="absolute top-0 right-0 text-[9px] px-1 rounded bg-black/70 text-sky-300 whitespace-nowrap pointer-events-none">
                        {txt.scroll.mode === 'crawl' ? t('canvas.crawlBadge', '↑ scrolls by itself') : t('canvas.scrollBadge', '↕ player scrolls')}
                    </span>
                </div>;
            }

            return <div
                className={`w-full h-full flex p-1 ${hAlignClass} ${vAlignClass}`}
                style={txtStyle}
            >
                <div><GradientText style={extractTextGradientStyle(txt.font)}>{withFirstLetter(txt.text, txt.firstLetter, txt.font?.family)}</GradientText></div>
            </div>;
        }
        case UIElementType.Image: {
            const img = element as UIImageElement;
            const bgType = img.background?.type || (img.image ? img.image.type : null);
            const bgValue = img.background?.type === 'color' ? img.background.value :
                           img.background?.type ? img.background.assetId :
                           img.image?.id || null;
            
            const imgFrame: React.CSSProperties | undefined = img.frame ? {
                ...frameFillStyle(img.frame, { fillColor: bgType === 'color' && typeof bgValue === 'string' ? bgValue : undefined }),
                overflow: 'hidden',
                filter: frameDropShadow(img.frame),
            } : undefined;

            if (bgType === 'color' && typeof bgValue === 'string') {
                return <div className="w-full h-full" style={{ backgroundColor: bgValue, ...imgFrame }} />;
            }
            
            const url = bgValue ? (
                bgType === 'video'
                    ? (project.videos[bgValue]?.videoUrl || (project.backgrounds[bgValue] as any)?.videoUrl || (project.images[bgValue] as any)?.videoUrl)
                    : project.images[bgValue]?.imageUrl || project.backgrounds[bgValue]?.imageUrl
            ) : null;
            
            if (!url) {
                return <div className="w-full h-full bg-[var(--bg-primary)]/50 flex items-center justify-center text-slate-500">
                    {bgType === 'color' ? 'Color' : 'Image/Video'}
                </div>;
            }
            
            const objectFit = img.objectFit || 'contain';
            const fit = !!img.fitToContent;
            const mediaStyle: React.CSSProperties = fit
                ? { maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit, display: 'block' }
                : { width: '100%', height: '100%', objectFit };

            if (bgType === 'video') {
                const videoSettings=screenElementVideoSettings(img,true);
                const trim=resolveVideoTrim(videoSettings,project.videos[bgValue] || project.images[bgValue] || project.backgrounds[bgValue]);
                const v = <TrimmedVideo
                    src={url}
                    autoPlay
                    muted
                    loop={videoSettings.loop ?? true}
                    trimStart={trim.start} trimEnd={trim.end}
                    playsInline
                    className="pointer-events-none"
                    style={mediaStyle}
                />;
                return fit ? <div className="w-full h-full flex items-center justify-center overflow-hidden" style={imgFrame}>{v}</div> : <div className="w-full h-full" style={imgFrame}>{v}</div>;
            }

            const im = <img src={url} alt="" style={mediaStyle} />;
            return fit ? <div className="w-full h-full flex items-center justify-center overflow-hidden" style={imgFrame}>{im}</div> : <div className="w-full h-full" style={imgFrame}>{im}</div>;
        }
        case UIElementType.SaveSlotGrid: {
            const slotEl = element as UISaveSlotGridElement;
            const slotBgColor = slotEl.slotBackgroundColor || '#1e293b';
            const slotBorderColor = slotEl.slotBorderColor || '#475569';
            const slotHeaderColor = slotEl.slotHeaderColor || '#7dd3fc';
            const baseFont = fontSettingsToStyle(slotEl.font);
            const emptySlotStyle = slotEl.emptySlotFont
                ? fontSettingsToStyle(slotEl.emptySlotFont)
                : { color: slotEl.emptySlotTextColor || '#a0aec0', fontSize: baseFont.fontSize, fontFamily: cssFontFamily(baseFont.fontFamily) };
            const emptySlotTextAlign = (emptySlotStyle as any).textAlign ?? 'center';
            const emptySlotJustify = emptySlotTextAlign === 'right' ? 'flex-end' : emptySlotTextAlign === 'left' ? 'flex-start' : 'center';
            const navBtnStyle: React.CSSProperties = slotEl.navButtonFont
                ? { ...fontSettingsToStyle(slotEl.navButtonFont), backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '4px', padding: '2px 10px' }
                : { color: slotHeaderColor, fontFamily: cssFontFamily(baseFont.fontFamily), fontSize: baseFont.fontSize, fontWeight: 'bold' as const, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '4px', padding: '2px 10px' };
            const pageIndicatorStyle: React.CSSProperties = slotEl.pageIndicatorFont
                ? fontSettingsToStyle(slotEl.pageIndicatorFont)
                : { color: slotHeaderColor, fontFamily: cssFontFamily(baseFont.fontFamily), fontSize: baseFont.fontSize };
            const previewPerPage = Math.max(1, slotEl.slotsPerPage ?? 4);
            const previewIsSave = !!project.uiScreens[project.ui.saveScreenId ?? '']?.elements[slotEl.id] && project.ui.saveScreenId !== project.ui.loadScreenId;
            const previewColumns = Math.max(1, slotEl.slotColumns ?? (previewPerPage <= 4 ? 2 : Math.ceil(Math.sqrt(previewPerPage))));
            const totalPages = Math.max(1, Math.ceil(slotEl.slotCount / previewPerPage));
            const prevLabel = slotEl.prevButtonText ?? t('menuEditor.prev');
            const nextLabel = slotEl.nextButtonText ?? t('menuEditor.next');
            return (
                <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden' }}>
                    {!previewIsSave && slotEl.showAutosave && <div className="rounded border p-2 text-sm text-center">{slotEl.autosaveLabel || t('menuEditor.autosave', 'Autosave')}{' — '}{slotEl.emptySlotText || t('menuEditor.empty', 'Empty')}</div>}
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${previewColumns}, 1fr)`, gap: '3%', padding: '2%', flex: '1 1 0', minHeight: 0, boxSizing: 'border-box', overflow: 'hidden' }}>
                        {Array.from({ length: Math.min(slotEl.slotCount, previewPerPage) }).map((_, i) => (
                            <div
                                key={i}
                                style={{ backgroundColor: slotBgColor, borderColor: slotBorderColor, borderWidth: 2, borderStyle: 'solid', borderRadius: 8, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                            >
                                {isSlotDesignActive(slotEl.slotDesign) ? (
                                    <DesignedSlotPreview el={slotEl} project={project} slotNumber={i + 1} />
                                ) : <>
                                <div style={{ position: 'relative', flex: '1 1 0', minHeight: 0, overflow: 'hidden' }}>
                                    <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: emptySlotJustify, padding: '0 8%' }}>
                                        <span style={{ ...emptySlotStyle, textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>{slotEl.emptySlotText}</span>
                                    </div>
                                    {!slotEl.hideSlotLabel && (
                                        <div style={{ position: 'absolute', top: '4px', left: '4px', ...baseFont, color: slotHeaderColor, fontWeight: 'bold', margin: 0, textShadow: '0 2px 4px rgba(0,0,0,0.7)', zIndex: 10 }}>{t('menuEditor.slot', { n: i + 1 })}</div>
                                    )}
                                </div>
                                {!slotEl.hideInfoBar && (
                                    <div style={{ flex: '0 0 auto', padding: '4px 8px 6px', backgroundColor: 'rgba(0,0,0,0.35)' }} />
                                )}
                                </>}
                            </div>
                        ))}
                    </div>
                    {totalPages > 1 && !(slotEl.hideNavButtons && slotEl.hidePageIndicator) && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem', padding: '0.5rem 0', flexShrink: 0 }}>
                            {!slotEl.hideNavButtons && <span style={{ ...navBtnStyle, opacity: 0.3 }}>{prevLabel}</span>}
                            {!slotEl.hidePageIndicator && <span style={pageIndicatorStyle}>{t('menuEditor.page', { total: totalPages })}</span>}
                            {!slotEl.hideNavButtons && <span style={navBtnStyle}>{nextLabel}</span>}
                        </div>
                    )}
                </div>
            );
        }
        case UIElementType.SettingsSlider: {
            const el = element as UISettingsSliderElement;
            const range = settingSliderRange(el.setting);
            const min = el.variableId ? el.minValue ?? 0 : range.min;
            const max = el.variableId ? el.maxValue ?? 100 : range.max;
            const value = el.variableId ? Number(project.variables[el.variableId]?.defaultValue ?? min) : Number((project.ui.defaultGameSettings as any)?.[el.setting] ?? settingDefault(el.setting));
            const url = (ref:any) => ref?.id ? project.images[ref.id]?.imageUrl || project.backgrounds[ref.id]?.imageUrl : null;
            const thumb = url(el.thumbImage), track = url(el.trackImage);
            const canvasScaled = { '--slider-thumb-size': `calc(var(--font-scale, 1) * ${el.thumbSize || 20}px)`, '--slider-track-height': `calc(var(--font-scale, 1) * ${el.trackHeight || 8}px)` } as React.CSSProperties;
            return <div className="w-full h-full flex items-center"><input type="range" min={min} max={max} step={el.variableId ? 'any' : range.step} value={value} onChange={()=>{}} tabIndex={-1} style={{...sliderStyle(el,value,min,max,thumb,track),...canvasScaled,pointerEvents:'none'}} className={thumb || track || el.fillColor ? 'custom-slider' : ''} /></div>;
        }
        case UIElementType.SettingsToggle: {
            const el = element as UISettingsToggleElement;
            const current = el.variableId ? project.variables[el.variableId]?.defaultValue : project.ui.defaultGameSettings?.[el.setting];
            const checked = el.variableId && el.checkedValue !== undefined && el.uncheckedValue !== undefined ? boundControlEquals(project,el.variableId,current,el.checkedValue) : Boolean(current);
            const ref = checked ? el.checkedImage : el.uncheckedImage;
            const url = ref?.id ? project.images[ref.id]?.imageUrl || project.backgrounds[ref.id]?.imageUrl : null;
            const size = `calc(var(--font-scale, 1) * ${(el as any).size || 20}px)`;
            return <div className="w-full h-full flex items-center gap-2">
                {url ? <img src={url} alt="" style={{width:size,height:size,...({flexShrink:0}),objectFit:'contain'}} /> : <input type="checkbox" checked={checked} readOnly tabIndex={-1} style={{width:size,height:size,...({flexShrink:0}),accentColor:el.checkboxColor || '#3b82f6',pointerEvents:'none'}} />}
                <label style={fontSettingsToStyle(el.font)}><GradientText style={extractTextGradientStyle(el.font)}>{el.text}</GradientText></label>
            </div>;
        }
        case UIElementType.CharacterPreview:
             const charEl = element as UICharacterPreviewElement;
             const look = characterPreviewLook(charEl, project, startingValues(project), { onCanvas: true });
             if (!look) {
                 return <div className="w-full h-full border-2 border-dashed border-[var(--bg-tertiary)] flex items-center justify-center text-center text-[var(--text-secondary)]">
                     <span className="bg-black/50 p-1 rounded text-xs">{charEl.characterSource === 'player' ? "⟨ Player's Character ⟩ — shown in-game" : t('menuEditor.noCharacterSelected')}</span>
                 </div>;
             }
             const char = look.character;
             return <div className="w-full h-full border-2 border-dashed border-[var(--accent-purple)] flex items-center justify-center relative overflow-hidden bg-black/20">
                 <CharacterComposite character={char} poseId={look.poseId} selection={layerId => look.picks[layerId] ?? null} />
                 <span className="absolute bottom-1 left-1 right-1 text-center z-10 bg-black/70 p-1 rounded text-xs text-white">
                     {characterEffectLabel(char)}
                 </span>
             </div>;
        case UIElementType.TextInput: {
            const el = element as UITextInputElement;
            return <input type="text" placeholder={el.placeholder} value={String(project.variables[el.variableId]?.defaultValue ?? '')} readOnly tabIndex={-1} className="w-full h-full outline-none" style={{...nativeFieldStyle(el,true),pointerEvents:'none'}} />;
        }
        case UIElementType.Dropdown: {
            const el = element as UIDropdownElement;
            const current = project.variables[el.variableId]?.defaultValue;
            const option = el.options.find(o=>boundControlEquals(project,el.variableId,current,o.value));
            return <select value={String(option?.value ?? '')} onChange={()=>{}} tabIndex={-1} className="w-full h-full outline-none" style={{...nativeFieldStyle(el,true),direction:el.arrowSide === 'left' ? 'rtl' : 'ltr',textAlign:el.arrowSide === 'left' ? 'right' : 'left',pointerEvents:'none'}}>
                {!option && <option value="" hidden disabled />}
                {el.options.map(o=><option key={o.id} value={String(o.value)}>{o.label}</option>)}
            </select>;
        }
        case UIElementType.Checkbox: {
            const el = element as UICheckboxElement, size = (el as any).size || 20;
            const checked = boundControlEquals(project,el.variableId,project.variables[el.variableId]?.defaultValue,el.checkedValue);
            return <div className="w-full h-full flex items-center gap-2"><input type="checkbox" checked={checked} readOnly tabIndex={-1} style={{width:size,height:size,accentColor:el.checkboxColor || '#3b82f6',pointerEvents:'none'}} /><span style={{...(fontSettingsToStyle({...el.font,color:el.labelColor || el.font?.color || '#f1f5f9'})),color:el.labelColor || el.font?.color || '#f1f5f9'}}><span style={(extractTextGradientStyle(el.font) || undefined)}>{el.label}</span></span></div>;
        }
        case UIElementType.AssetCycler:
            const cycler = element as UIAssetCyclerElement;
            const cyclerChar = project.characters[cycler.characterId];
            const cyclerLayer = cyclerChar?.layers[cycler.layerId];
            const firstAssetId = cycler.assetIds[0];
            const firstAsset = firstAssetId && cyclerLayer ? cyclerLayer.assets[firstAssetId] : null;
            
            return <div className="w-full h-full flex flex-col gap-1 items-center justify-center p-2 rounded" style={{ backgroundColor: cycler.backgroundColor || 'rgba(30, 41, 59, 0.8)' }}>
                {cycler.label && (
                    <div style={{...fontSettingsToStyle(cycler.font), fontSize: `calc(var(--font-scale, 1) * ${(cycler.font?.size || 16) * 0.8}px)`, opacity: 0.8}} className="text-center">
                        <GradientText style={extractTextGradientStyle(cycler.font)}>{cycler.label}</GradientText>
                    </div>
                )}
                <div className="flex items-center gap-3 w-full">
                    <div style={{ color: cycler.arrowColor || '#a855f7', fontSize: `calc(var(--font-scale, 1) * ${cycler.arrowSize || 24}px)` }}>◀</div>
                    <div className="flex-1 text-center overflow-hidden" style={fontSettingsToStyle(cycler.font)}>
                        <GradientText style={extractTextGradientStyle(cycler.font)}>{cycler.showAssetName && firstAsset ? firstAsset.name : `1 / ${cycler.assetIds.length}`}</GradientText>
                    </div>
                    <div style={{ color: cycler.arrowColor || '#a855f7', fontSize: `calc(var(--font-scale, 1) * ${cycler.arrowSize || 24}px)` }}>▶</div>
                </div>
            </div>;
        case UIElementType.CGGallery:
            const gallery = element as UICGGalleryElement;
            const cols = gallery.columns || (project.cgGallery?.columns) || 4;
            const cgGalleryEntries = orderedCatalog(project.cgGallery?.entries,false) as any[];
            const filteredEntries = gallery.categoryFilter
                ? cgGalleryEntries.filter(e => e.category === gallery.categoryFilter)
                : cgGalleryEntries;
            const displayCount = Math.min(filteredEntries.length || cols * 2, cols * 3);
            return <div className="w-full h-full overflow-hidden rounded p-2" style={{ backgroundColor: gallery.backgroundColor || 'rgba(15, 23, 42, 0.9)' }}>
                <div className="grid gap-1 h-full" style={{
                    gridTemplateColumns: `repeat(${cols}, 1fr)`,
                    gap: `${authoredNumber(project,gallery.gap,8)}px`,
                }}>
                    {Array.from({ length: displayCount }).map((_, i) => {
                        const entry = filteredEntries[i];
                        const isLocked = entry && !galleryUnlocked(entry,Object.fromEntries(Object.values(project.variables).map((v:any)=>[v.id,v.defaultValue])),true);
                        return <div key={i} className="flex items-center justify-center text-xs" style={{
                            backgroundColor: isLocked ? (gallery.lockedColor || '#1e293b') : '#334155',
                            borderRadius: `${authoredNumber(project,gallery.thumbnailBorderRadius,8)}px`,
                            border: `1px solid ${gallery.thumbnailBorderColor || '#4D3273'}`,
                            aspectRatio: '16/9',
                            overflow: 'hidden',
                        }}>
                            {entry ? (isLocked ? (gallery.lockedText || '🔒') : <><SystemMedia project={project} asset={{type:'image',id:entry.thumbnailAssetId||entry.assetId}} style={{width:'100%',height:'100%',objectFit:'cover'}}/>{gallery.showNames!==false&&<span>{entry.name||'CG'}</span>}</>) : ''}
                        </div>;
                    })}
                </div>
            </div>;
        case UIElementType.ChapterSelect:
            return <ChapterSelectPreview element={element as UIChapterSelectElement} project={project} />;
        case UIElementType.MusicGallery:
            return <MusicGalleryPreview element={element as UIMusicGalleryElement} project={project} />;
        case UIElementType.Inventory:
            return <InventoryPreview inv={element as UIInventoryGridElement} project={project} />;
        case UIElementType.Meter: {
            const m = element as UIMeterElement;
            const boundVar = m.variableId ? project.variables[m.variableId] : undefined;
            const raw = Number(boundVar?.defaultValue ?? 0);
            const min = m.minValue ?? (boundVar as any)?.min ?? 0;
            const max = m.maxValue ?? (boundVar as any)?.max ?? 100;
            const pct = Math.max(0, Math.min(1, (raw - min) / ((max - min) || 1)));
            const dir = m.direction || 'ltr';
            const cut = (1 - pct) * 100;
            const clipPath = dir === 'rtl' ? `inset(0 0 0 ${cut}%)` : dir === 'up' ? `inset(${cut}% 0 0 0)` : `inset(0 ${cut}% 0 0)`;
            const meterBand = m.fillFromBand || m.valueFormat === 'band' ? resolveBand(boundVar, raw) : null;
            const bandFill = m.fillFromBand ? meterBand?.color : undefined;
            const fill = bandFill
                ? bandFill
                : (m.fillColorEnd
                    ? `linear-gradient(${dir === 'up' ? '0deg' : '90deg'}, ${m.fillColor || '#a78bfa'}, ${m.fillColorEnd})`
                    : (m.fillColor || '#a78bfa'));
            const radius = m.borderRadius ?? 6;
            const valueText = m.valueFormat === 'percent' ? `${Math.round(pct * 100)}%`
                : m.valueFormat === 'valueMax' ? `${raw}/${max}`
                : m.valueFormat === 'band' ? (meterBand ? `${meterBand.icon ? `${meterBand.icon} ` : ''}${meterBand.name}` : `${raw}`)
                : `${raw}`;
            const labelStyle: React.CSSProperties = { ...fontSettingsToStyle(m.labelFont), lineHeight: 1.1, flexShrink: 0 };
            const valueStyle: React.CSSProperties = fontSettingsToStyle(m.valueFont);
            const meterArtUrl = (a?: { id: VNID } | null) => a ? ((project.images[a.id] as any)?.imageUrl || (project.backgrounds[a.id] as any)?.imageUrl || null) : null;
            const fillImageUrl = meterArtUrl(m.fillImage);
            const bgImageUrl = meterArtUrl(m.backgroundImage);
            const fillBackground = fillImageUrl ? undefined : fill;
            const alignYFlex = (a?: string) => a === 'center' ? 'center' : (a === 'right' || a === 'bottom') ? 'flex-end' : 'flex-start';
            if (m.style === 'icons') {
                const n = Math.max(1, m.iconCount ?? 3);
                const stepSize = m.iconStep === 'quarter' ? 0.25 : m.iconStep === 'half' ? 0.5 : 1;
                const iconUrl = (a?: { id: VNID } | null) => a ? ((project.images[a.id] as any)?.imageUrl || (project.backgrounds[a.id] as any)?.imageUrl || null) : null;
                const fullUrl = iconUrl(m.iconImage);
                const emptyUrl = iconUrl(m.iconEmptyImage);
                const iconSize = m.iconSize ?? 24;
                const iconGap = m.iconGap ?? 4;
                const filledUnits = pct * n;
                const alignToFlex = (a?: string) => a === 'center' ? 'center' : (a === 'right' || a === 'bottom') ? 'flex-end' : 'flex-start';
                return <div className="w-full h-full flex flex-col gap-0.5" style={{ justifyContent: alignToFlex(m.alignY), overflow: 'visible' }}>
                    {m.showLabel && <div className="truncate" style={labelStyle}>{m.label || boundVar?.name || 'Meter'}</div>}
                    <div className="flex flex-wrap items-center" style={{ gap: iconGap, justifyContent: alignToFlex(m.alignX) }}>
                        {Array.from({ length: n }).map((_, i) => {
                            let frac = Math.max(0, Math.min(1, filledUnits - i));
                            frac = Math.round(frac / stepSize) * stepSize;
                            return <div key={i} style={{ position: 'relative', width: iconSize, height: iconSize, flexShrink: 0 }}>
                                {emptyUrl
                                    ? <img src={emptyUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />
                                    : fullUrl
                                        ? <img src={fullUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: 0.25, filter: 'grayscale(1)' }} />
                                        : <div style={{ position: 'absolute', inset: 0, borderRadius: 4, border: `1px solid ${m.borderColor || m.fillColor || '#a78bfa'}`, opacity: 0.3 }} />}
                                {frac > 0 && (fullUrl
                                    ? <img src={fullUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', clipPath: `inset(0 ${(1 - frac) * 100}% 0 0)` }} />
                                    : <div style={{ position: 'absolute', inset: 0, borderRadius: 4, background: fill, clipPath: `inset(0 ${(1 - frac) * 100}% 0 0)` }} />)}
                            </div>;
                        })}
                        {m.showValue && <div style={{ ...valueStyle, marginLeft: 4, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>{valueText}</div>}
                    </div>
                </div>;
            }
            if (m.style === 'battery' || m.style === 'segments') {
                const fc = m.borderColor || m.fillColor || '#a78bfa';
                const labelEl = m.showLabel ? <div className="truncate" style={labelStyle}>{m.label || boundVar?.name || 'Meter'}</div> : null;
                const valueEl = m.showValue ? (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...valueStyle, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>{valueText}</div>
                ) : null;
                let body: React.ReactNode;
                if (m.style === 'battery') {
                    body = (
                        <div style={{ display: 'flex', alignItems: 'stretch', flex: 1, minHeight: 6, gap: 1 }}>
                            <div style={{ position: 'relative', flex: 1, borderRadius: Math.min(radius, 4), overflow: 'hidden', border: `2px solid ${fc}`, backgroundColor: m.backgroundColor || 'rgba(0,0,0,0.35)' }}>
                                <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${pct * 100}%`, background: fillBackground, ...(fillImageUrl ? { backgroundImage: `url(${fillImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}) }} />
                                {valueEl}
                            </div>
                            <div style={{ alignSelf: 'center', width: 4, height: '45%', minHeight: 4, borderRadius: '0 2px 2px 0', backgroundColor: fc }} />
                        </div>
                    );
                } else {
                    const segN = Math.max(1, m.segmentCount ?? 10);
                    const filled = Math.round(pct * segN);
                    body = (
                        <div style={{ position: 'relative', display: 'flex', flex: 1, minHeight: 6, gap: m.segmentGap ?? 2 }}>
                            {Array.from({ length: segN }).map((_, i) => (
                                <div key={i} style={{ flex: 1, borderRadius: Math.min(radius, 4), border: `1px solid ${fc}`, background: i < filled ? fill : (m.backgroundColor || 'rgba(0,0,0,0.35)') }} />
                            ))}
                            {valueEl}
                        </div>
                    );
                }
                return <div className="w-full h-full flex flex-col gap-0.5" style={{ justifyContent: alignYFlex(m.alignY) }}>{labelEl}{body}</div>;
            }
            return <div className="w-full h-full flex flex-col gap-0.5" style={{ justifyContent: alignYFlex(m.alignY) }}>
                {m.showLabel && <div className="truncate" style={labelStyle}>{m.label || boundVar?.name || 'Meter'}</div>}
                <div className="relative flex-1 overflow-hidden" style={{
                    minHeight: 4,
                    borderRadius: radius,
                    backgroundColor: m.backgroundColor || 'rgba(0,0,0,0.4)',
                    ...(bgImageUrl ? { backgroundImage: `url(${bgImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
                    ...(m.borderColor ? { border: `1px solid ${m.borderColor}` } : {}),
                }}>
                    <div className="absolute inset-0" style={{ clipPath, background: fillBackground, ...(fillImageUrl ? { backgroundImage: `url(${fillImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}), borderRadius: radius }} />
                    {m.showValue && <div className="absolute inset-0 flex items-center justify-center" style={{ ...valueStyle, textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>{valueText}</div>}
                </div>
            </div>;
        }
        case UIElementType.Timer: {
            const tm = element as any;
            return <div className="w-full h-full flex items-center justify-center gap-1 rounded border border-dashed" style={{ borderColor: 'rgba(251,191,36,0.6)', background: 'rgba(245,158,11,0.12)', color: '#fcd34d', fontSize: 10, fontWeight: 600 }}>⏱ {tm.durationSeconds ?? 3}s{tm.loop ? ' ↻' : ''}</div>;
        }
        case UIElementType.Item: {
            const itemEl = element as any;
            const item = itemEl.itemId ? project.items?.[itemEl.itemId] : undefined;
            const icon = item?.icon;
            const iconUrl = icon
                ? (icon.type === 'video'
                    ? ((project.videos[icon.id] as any)?.videoUrl || null)
                    : ((project.images[icon.id] as any)?.imageUrl || (project.backgrounds[icon.id] as any)?.imageUrl || null))
                : null;
            return (
                <div className="w-full h-full flex flex-col items-center justify-center relative">
                    {iconUrl
                        ? <img src={iconUrl} alt="" draggable={false} className="pointer-events-none" style={{ width: '100%', height: itemEl.showName ? '78%' : '100%', objectFit: 'contain' }} />
                        : <div className="w-full flex-1 flex items-center justify-center text-2xl border-2 border-dashed border-[var(--bg-tertiary)] rounded select-none">🎒</div>}
                    {itemEl.showName && <span className="text-xs text-white truncate w-full text-center" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>{item?.name ?? '—'}</span>}
                    {itemEl.showCount && <span className="absolute top-0 right-0 bg-black/70 text-white text-[10px] px-1 rounded-bl">×1</span>}
                    {itemEl.mode === 'pickup' && <span className="absolute bottom-0 left-0 bg-emerald-600/80 text-white text-[9px] px-1 rounded-tr pointer-events-none">pickup</span>}
                </div>
            );
        }
        case UIElementType.Customizer: {
            const cz = element as UICustomizerElement;
            const czChar = cz.characterId ? project.characters[cz.characterId] : null;
            if (!czChar) return <div className="w-full h-full border-2 border-dashed border-[var(--accent-purple)] flex items-center justify-center text-[var(--text-secondary)]"><span className="bg-black/50 p-1 rounded text-xs">{t('hc.customizerPickACharacter', 'Customizer — pick a character')}</span></div>;
            const czLayout = cz.layout === 'free' ? 'preview-left' : (cz.layout || 'preview-left');
            const czPv = `${cz.previewPercent ?? 45}%`;
            const czUiImg = (a?: { id: string } | null) => a ? ((project.images[a.id] as any)?.imageUrl || (project.backgrounds[a.id] as any)?.imageUrl || null) : null;
            const czFrameUrl = czUiImg(cz.backgroundImage);
            const czPreview = (
                <div className="relative" style={czLayout === 'preview-top' ? { height: czPv, width: '100%', flexShrink: 0 } : { width: czPv, height: '100%', flexShrink: 0 }}>
                    <CustomizerSprite cz={cz} project={project} />
                </div>
            );
            const czPickers = <CustomizerPickers cz={cz} project={project} />;
            return <div className="w-full h-full overflow-hidden flex" style={{ background: cz.backgroundColor || 'rgba(0,0,0,0.25)', ...(czFrameUrl ? { backgroundImage: `url(${czFrameUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}), borderRadius: cz.borderRadius ?? 8, border: cz.borderColor ? `1px solid ${cz.borderColor}` : '1px dashed var(--accent-purple)', flexDirection: czLayout === 'preview-top' ? 'column' : 'row' }}>
                {czLayout === 'preview-right' ? <>{czPickers}{czPreview}</> : <>{czPreview}{czPickers}</>}
            </div>;
        }
        case UIElementType.Custom: {
            const el = element as UICustomElement;
            const def = pluginManager.getUIElementType(el.pluginType);
            if (!def) return <div className="w-full h-full bg-amber-500/20 text-amber-300 text-[10px] flex items-center justify-center text-center p-1">{t('hc.customElementItsExtensionIsn', 'Custom element — its extension isn\'t enabled.')}</div>;
            const getVar = (nameOrId: string) => {
                let id = nameOrId;
                if (!(project.variables as any)[id]) {
                    const found = Object.values(project.variables).find((v: any) => v.name?.toLowerCase() === String(nameOrId).toLowerCase()) as any;
                    if (found) id = found.id;
                }
                return (project.variables as any)[id]?.defaultValue;
            };
            let html = '';
            try { html = sanitizeHtml(def.render(el.props || {}, { getVariable: getVar, isEditor: true })); }
            catch (e) { html = '<div style="color:#f87171;font:11px sans-serif;padding:4px">' + t('hc.renderError', 'render error') + '</div>'; }
            return <div className="w-full h-full overflow-hidden" style={{ pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: html }} />;
        }
        default:
            return <div className="w-full h-full bg-red-500/20 text-red-300">{t('hc.unknownElement', 'Unknown Element')}</div>;
    }
}


const MenuEditor: React.FC<{
    activeScreenId: VNID,
    selectedElementIds: VNID[],
    setSelectedElementIds: (ids: VNID[]) => void,
    isPlaying?: boolean,
    onNavigateToScreen?: (screenId: VNID) => void,
    hiddenElementIds?: Set<VNID>,
}> = ({ activeScreenId, selectedElementIds, setSelectedElementIds, isPlaying, onNavigateToScreen, hiddenElementIds }) => {
    const { t } = useTranslation('ui');
    const { project, dispatch, undo } = useProject();
    const {reviewTransaction,review:systemGenerationReview}=useSystemGenerationReview(project,dispatch,result=>{if(result?.screenId)onNavigateToScreen?.(result.screenId);if(result?.elementId)setSelectedElementIds([result.elementId]);});
    const toast = useToast();
    const screen = project.uiScreens[activeScreenId];
    const [showEffects,setShowEffects]=useState(false);
    const [showWizard, setShowWizard] = useState(false);
    const [videoReloadNonce, setVideoReloadNonce] = useState(0);
    useEffect(() => {
        const onPlayEnded = () => setVideoReloadNonce(n => n + 1);
        window.addEventListener('flourish:playended', onPlayEnded);
        return () => window.removeEventListener('flourish:playended', onPlayEnded);
    }, []);
    const [showCGGalleryWizard, setShowCGGalleryWizard] = useState(false);
    const [showMusicGalleryWizard, setShowMusicGalleryWizard] = useState(false);
    const [showShopWizard, setShowShopWizard] = useState(false);
    const [showInventoryWizard, setShowInventoryWizard] = useState(false);
    const [showTemplateSelector, setShowTemplateSelector] = useState(false);
    const [addMenuOpen, setAddMenuOpen] = useState(false);
    useEffect(() => {
        if (!addMenuOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setAddMenuOpen(false); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [addMenuOpen]);

    const stageRef = useRef<HTMLDivElement>(null);
    const zoomContainerRef = useRef<HTMLDivElement>(null);
    const zoomCtl = useCanvasZoom(zoomContainerRef);
    const zoom = zoomCtl.zoom;
    const [viewportSize, setStageSize] = useState({ width: 0, height: 0 });
    const roomRef = useRef<HTMLDivElement>(null);
    const [roomSize,setRoomSize] = useState(viewportSize);
    const stageSize = screen?.lookAround?.enabled ? roomSize : viewportSize;
    const rafRef = useRef<number | null>(null);
    
    const clipboardRef = useRef<{ elements: VNUIElement[]; isCut: boolean; screenId?:string; controls?:import('../../features/player-controls/types').PlayerControls }>({ elements: [], isCut: false });

    useEffect(() => {
        if (!screen || selectedElementIds.length === 0) return;
        const alive = selectedElementIds.filter(id => !!screen.elements[id]);
        if (alive.length !== selectedElementIds.length) setSelectedElementIds(alive);
    }, [screen, selectedElementIds, setSelectedElementIds]);

    const [freeSlotFocus, setFreeSlotFocus] = useState<string | null>(null);

    const [snapEnabled, setSnapEnabled] = useState(false);
    const [menuSnapGuides, setMenuSnapGuides] = useState<SnapGuide[]>([]);

    const elementRects = React.useMemo(() => {
        const map = new Map<string, SnapRect>();
        for (const el of Object.values(screen?.elements || {}) as VNUIElement[]) {
            const e = el as any;
            const w = e.width ?? 0, h = e.height ?? 0, ax = e.anchorX ?? 0, ay = e.anchorY ?? 0;
            map.set(el.id, insetRect({ x: (e.x ?? 0) - ax * w, y: (e.y ?? 0) - ay * h, width: w, height: h }, e.contentBox));
        }
        return map;
    }, [screen?.elements]);
    const siblingsFor = useCallback((id: string): SnapRect[] => {
        const out: SnapRect[] = [];
        elementRects.forEach((r, k) => { if (k !== id) out.push(r); });
        return out;
    }, [elementRects]);

    const hWheelNodeRef = useRef<HTMLDivElement | null>(null);
    const hWheelFnRef = useRef<((e: WheelEvent) => void) | null>(null);
    const horizontalWheelRef = useCallback((el: HTMLDivElement | null) => {
        if (hWheelNodeRef.current && hWheelFnRef.current) hWheelNodeRef.current.removeEventListener('wheel', hWheelFnRef.current);
        hWheelNodeRef.current = el;
        if (el) {
            const onWheel = (e: WheelEvent) => {
                if (el.scrollWidth <= el.clientWidth) return;
                const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
                if (!delta) return;
                e.preventDefault();
                el.scrollLeft += delta;
            };
            hWheelFnRef.current = onWheel;
            el.addEventListener('wheel', onWheel, { passive: false });
        } else {
            hWheelFnRef.current = null;
        }
    }, []);

    const [isReady, setIsReady] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setIsReady(true), 50);
        return () => clearTimeout(timer);
    }, [activeScreenId]);

    useLayoutEffect(() => {
        const measure = () => {
            const parent = stageRef.current?.parentElement;
            if (!parent) return;
            const cs = getComputedStyle(parent);
            const pw = parent.clientWidth - parseFloat(cs.paddingLeft || '0') - parseFloat(cs.paddingRight || '0');
            const ph = parent.clientHeight - parseFloat(cs.paddingTop || '0') - parseFloat(cs.paddingBottom || '0');
            const ar = (project.gameResolution?.width || 1920) / (project.gameResolution?.height || 1080);
            let w = pw;
            let h = w / ar;
            if (h > ph) { h = ph; w = h * ar; }
            w *= zoom;
            h *= zoom;
            if (w > 0 && h > 0) {
                setStageSize(prev => (Math.round(prev.width) === Math.round(w) && Math.round(prev.height) === Math.round(h))
                    ? prev
                    : { width: Math.round(w), height: Math.round(h) });
            }
        };
        const updateSize = () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            rafRef.current = requestAnimationFrame(measure);
        };
        const resizeObserver = new ResizeObserver(updateSize);
        const parent = stageRef.current?.parentElement;
        if (parent) resizeObserver.observe(parent);
        measure();
        return () => {
            resizeObserver.disconnect();
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
            }
        };
    }, [activeScreenId, project.gameResolution?.width, project.gameResolution?.height, zoom]);

    const generateNewId = (): VNID => `elem-${Math.random().toString(36).substring(2, 9)}` as VNID;

    const handleCopy = useCallback(() => {
        if (!screen || selectedElementIds.length === 0) return;
        const elements = selectedElementIds
            .map(id => screen.elements[id])
            .filter(Boolean) as VNUIElement[];
        clipboardRef.current = { elements: JSON.parse(JSON.stringify(elements)), isCut: false, screenId:activeScreenId, controls:structuredClone(screen.playerControls ?? {}) };
        toast.info(t('clipboard.copied', 'Copied ({{count}})', { count: elements.length }), { duration: 1500 });
    }, [screen, selectedElementIds, toast, activeScreenId]);

    const handleCut = useCallback(() => {
        if (!screen || selectedElementIds.length === 0) return;
        const elements = selectedElementIds
            .map(id => screen.elements[id])
            .filter(Boolean) as VNUIElement[];
        clipboardRef.current = { elements: JSON.parse(JSON.stringify(elements)), isCut: true, screenId:activeScreenId, controls:structuredClone(screen.playerControls ?? {}) };
        const cutActions:import('../../state/actions').ProjectMutationAction[]=selectedElementIds.map(id=>({type:'DELETE_UI_ELEMENT',payload:{screenId:activeScreenId,elementId:id}}));
        const kept=screen.playerControls?.movements?.filter(m=>!(m.target.kind==='element' && m.target.screenId===activeScreenId && selectedElementIds.includes(m.target.elementId)));
        if(kept && kept.length!==screen.playerControls?.movements?.length)cutActions.push({type:'UPDATE_UI_SCREEN',payload:{screenId:activeScreenId,updates:{playerControls:{...screen.playerControls,movements:kept}}}});
        dispatch({type:'APPLY_PROJECT_TRANSACTION',payload:{label:t('movement.title'),actions:cutActions}});
        setSelectedElementIds([]);
        toast.info(t('clipboard.cut', 'Cut ({{count}})', { count: elements.length }), { duration: 1500 });
    }, [screen, selectedElementIds, activeScreenId, dispatch, setSelectedElementIds, toast, t]);

    const handlePaste = useCallback(() => {
        const { elements, isCut, controls, screenId } = clipboardRef.current;
        if (elements.length === 0) return;
        const newIds: VNID[] = [];
        const ids=new Map<string,string>(elements.map((el:VNUIElement)=>[el.id,generateNewId()]));
        const copied=copyMovementControls(controls,ids,{kind:'screen',id:screenId ?? ''},activeScreenId,()=>crypto.randomUUID());
        const actions:import('../../state/actions').ProjectMutationAction[]=[];
        (isCut ? elements : remapGroupIds(elements as VNUIElement[], () => 'grp-' + generateNewId())).forEach(el => {
            const newId = ids.get(el.id)!;
            const clone: VNUIElement = {
                ...JSON.parse(JSON.stringify(el)),
                id: newId,
                name: isCut ? el.name : `${el.name} (copy)`,
                x: el.x + (isCut ? 0 : 2),
                y: el.y + (isCut ? 0 : 2),
            };
            if(clone.type===UIElementType.PlayerControls && clone.controlId && copied.controlIds.has(clone.controlId)){clone.controlId=copied.controlIds.get(clone.controlId);clone.controlOwner={kind:'screen',screenId:activeScreenId};}
            actions.push({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: clone } });
            newIds.push(newId);
        });
        if(copied.movements.length)actions.push({type:'UPDATE_UI_SCREEN',payload:{screenId:activeScreenId,updates:{playerControls:{...screen?.playerControls,movements:[...(screen?.playerControls?.movements ?? []),...copied.movements]}}}});
        dispatch({type:'APPLY_PROJECT_TRANSACTION',payload:{label:t('movement.title'),actions}});
        setSelectedElementIds(newIds);
        if (isCut) {
            clipboardRef.current = { elements: [], isCut: false };
        }
    }, [activeScreenId, dispatch, setSelectedElementIds, toast, screen, t]);

    const handleDeleteSelected = useCallback(() => {
        if (selectedElementIds.length === 0) return;
        const count = selectedElementIds.length;
        const deleted = (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('clipboard.deleteLabel', 'Delete elements'), actions: selectedElementIds.map(id => ({ type: 'DELETE_UI_ELEMENT', payload: { screenId: activeScreenId, elementId: id } })) } });
        setSelectedElementIds([]);
        if (deleted !== false) toast.info(t('clipboard.deleted', 'Deleted ({{count}})', { count }), { duration: 5000, action: { label: t('common:undo', 'Undo'), onClick: undo } });
    }, [selectedElementIds, activeScreenId, dispatch, setSelectedElementIds, toast, t, undo]);

    const handleSelectAll = useCallback(() => {
        if (!screen) return;
        const allIds = Object.keys(screen.elements) as VNID[];
        setSelectedElementIds(allIds);
    }, [screen, setSelectedElementIds, toast]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
                return;
            }
            if (!screen) return;

            const isCtrl = e.ctrlKey || e.metaKey;

            if (isCtrl && e.key === 'c') {
                e.preventDefault();
                handleCopy();
            } else if (isCtrl && e.key === 'x') {
                e.preventDefault();
                handleCut();
            } else if (isCtrl && e.key === 'v') {
                e.preventDefault();
                handlePaste();
            } else if (isCtrl && e.key === 'a') {
                e.preventDefault();
                handleSelectAll();
            } else if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                handleDeleteSelected();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                if (selectedElementIds.length === 0) return;
                e.preventDefault();
                const step = e.shiftKey ? 2 : 0.5;
                const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
                const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
                const nudges = selectedElementIds.map(id => screen.elements[id]).filter(el => el && !el.locked).map(el => ({
                    type: 'UPDATE_UI_ELEMENT' as const,
                    payload: { screenId: activeScreenId, elementId: el.id, updates: {
                        x: Math.round(Math.max(0, Math.min(100, (el.x ?? 0) + dx)) * 100) / 100,
                        y: Math.round(Math.max(0, Math.min(100, (el.y ?? 0) + dy)) * 100) / 100,
                    } },
                }));
                if (nudges.length) dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('arrange.moveLabel', 'Move elements'), actions: nudges } } as any);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [screen, handleCopy, handleCut, handlePaste, handleSelectAll, handleDeleteSelected, selectedElementIds, activeScreenId, dispatch]);

    if (!screen) return <Panel title={t('menuEditor.title')}>{t('menuEditor.screenNotFound')}</Panel>;

    const handleUpdateElement = (elementId: VNID, updates: Partial<VNUIElement>) => {
        dispatch({ type: 'UPDATE_UI_ELEMENT', payload: { screenId: activeScreenId, elementId, updates } });
    };

    const elementImageUrl = (el: VNUIElement): string | undefined => {
        const e = el as any;
        if (el.type === UIElementType.Button) {
            const img = e.image as { type: 'image' | 'video'; id: VNID } | null;
            if (!img?.id || img.type === 'video') return undefined;
            return project.images[img.id]?.imageUrl || project.backgrounds[img.id]?.imageUrl || undefined;
        }
        if (el.type === UIElementType.Image) {
            const bg = e.background;
            if (bg?.type === 'color') return undefined;
            const id = bg?.assetId || e.image?.id;
            if (!id || (bg && bg.type === 'video')) return undefined;
            return project.images[id]?.imageUrl || project.backgrounds[id]?.imageUrl || undefined;
        }
        return undefined;
    };
    const trimElementContentBox = async (el: VNUIElement, boxAspect: number) => {
        const url = elementImageUrl(el);
        if (!url) return;
        const box = await computeAlphaBounds(url, { boxAspect });
        if (box) handleUpdateElement(el.id, { contentBox: box } as Partial<VNUIElement>);
    };

    const handleUpdateSlotRect = (elementId: VNID, index: number, rect: { x: number; y: number; width: number; height: number }) => {
        const el = screen?.elements?.[elementId] as UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | undefined;
        if (!el) return;
        const rects = [...(el.slotRects || [])];
        rects[index] = rect;
        handleUpdateElement(elementId, { slotRects: rects } as Partial<VNUIElement>);
    };

    const handleUpdateCustomizerRect = (elementId: VNID, field: 'previewRect' | 'pickersRect', rect: { x: number; y: number; width: number; height: number }) => {
        handleUpdateElement(elementId, { [field]: rect } as Partial<VNUIElement>);
    };

    const handleUpdateInteractive = useCallback((elementId: VNID, updates: { x?: number; y?: number; width?: number; height?: number; points?: number[]; shape?: string }) => {
        dispatch({
            type: 'UPDATE_UI_ELEMENT',
            payload: { screenId: activeScreenId, elementId, updates: updates as Partial<VNUIElement> },
        });
    }, [dispatch, activeScreenId]);

    const [traceElementId, setTraceElementId] = useState<VNID | null>(null);
    useEffect(() => subscribeTrace((target: TraceTarget) => {
        if (target.kind === 'screen-element' && target.screenId === activeScreenId && screen?.elements?.[target.elementId]) {
            setTraceElementId(target.elementId as VNID);
        }
    }), [activeScreenId, screen]);

    const [imageMapElementId, setImageMapElementId] = useState<VNID | null>(null);
    useEffect(() => subscribeImageMapStudio((elementId) => setImageMapElementId(elementId as VNID)), []);
    
    const extensionUIElementTypes = useExtensionUIElementTypes();

    const withProjectStyle = <T extends VNUIElement>(el: T): T => {
        const kind = styleKindFor(el);
        const values = kind ? project.uiStyles?.[kind] : undefined;
        return kind && values ? { ...el, ...styleUpdatesForElement({ ...el, styleRef: kind } as VNUIElement, kind, values), styleRef: kind } as T : el;
    };
    const handleAddElement = (type: UIElementType) => {
        const created = createUIElement(type, project);
        const newElement = created ? withProjectStyle(created) : created;
        if(newElement?.type===UIElementType.PlayerControls)newElement.name=t('movement.touchElement');
        if (newElement) {
            dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: newElement } });
            setSelectedElementIds([newElement.id]);
        }
    };

    const handleAddCustomElement = (def: { type: string; displayName: string; defaultProps?: Record<string, any>; defaultSize?: { width: number; height: number } }) => {
        const newElement = createCustomUIElement(def.type, def.displayName, def.defaultProps, def.defaultSize);
        dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: newElement } });
        setSelectedElementIds([newElement.id]);
    };

    const handleAddVideoElement = () => {
        const newElement = createUIElement(UIElementType.Image, project) as UIImageElement;
        if (newElement) {
            newElement.name = 'Video';
            newElement.background = { type: 'video', assetId: null };
            newElement.image = null;
            dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: newElement } });
            setSelectedElementIds([newElement.id]);
        }
    };

    const handleAddPanel = () => {
        const panel = createUIElement(UIElementType.Image, project) as UIImageElement;
        if (!panel) return;
        panel.name = t('hc.elPanel', 'Panel');
        panel.background = { type: 'color', value: PANEL_FILL };
        panel.image = null;
        panel.frame = { ...PANEL_FRAME, shadow: PANEL_FRAME.shadow && { ...PANEL_FRAME.shadow } };
        panel.width = 40; panel.height = 50; panel.x = 50; panel.y = 50;
        Object.assign(panel, withProjectStyle(panel));
        const order = panelInsertOrder(screen?.elements || {}, panel.id);
        dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('hc.addPanel', 'Add panel'), actions: [
            { type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: panel } },
            { type: 'REORDER_UI_ELEMENTS', payload: { screenId: activeScreenId, elementIds: order } },
        ] } } as any);
        setSelectedElementIds([panel.id]);
    };

    const addElementGroups: { label: string; items: { key: string; label: string; title?: string; add: () => void }[] }[] = [
        { label: t('hc.addGroupBasics', 'Basics'), items: [
            { key: 'button', label: t('hc.elButton', 'Button'), add: () => handleAddElement(UIElementType.Button) },
            { key: 'text', label: t('hc.elText', 'Text'), add: () => handleAddElement(UIElementType.Text) },
            { key: 'image', label: t('hc.elImage', 'Image'), add: () => handleAddElement(UIElementType.Image) },
            { key: 'panel', label: t('hc.elPanel', 'Panel'), title: t('hc.panelTitle', 'A rounded box with a fill, border and shadow, to sit behind menu content'), add: handleAddPanel },
            { key: 'video', label: t('hc.elVideo', 'Video'), add: handleAddVideoElement },
        ] },
        { label: t('hc.addGroupInputs', 'Inputs'), items: [
            { key: 'textInput', label: t('hc.textInput', 'Text Input'), add: () => handleAddElement(UIElementType.TextInput) },
            { key: 'dropdown', label: t('hc.dropdown', 'Dropdown'), add: () => handleAddElement(UIElementType.Dropdown) },
            { key: 'checkbox', label: t('hc.checkbox', 'Checkbox'), add: () => handleAddElement(UIElementType.Checkbox) },
            { key: 'slider', label: t('hc.elSlider', 'Slider'), add: () => handleAddElement(UIElementType.SettingsSlider) },
            { key: 'toggle', label: t('hc.elToggle', 'Toggle'), add: () => handleAddElement(UIElementType.SettingsToggle) },
        ] },
        { label: t('hc.addGroupGalleries', 'Galleries'), items: [
            { key: 'cg', label: t('hc.cgGallery', 'CG Gallery'), add: () => handleAddElement(UIElementType.CGGallery) },
            { key: 'chapters', label: t('hc.chapterSelect', 'Chapter Select'), title: t('hc.chapterSelectTitle', 'A chapter menu: players pick a chapter and the story starts there'), add: () => handleAddElement(UIElementType.ChapterSelect) },
            { key: 'music', label: t('hc.musicGallery', 'Music Gallery'), title: t('hc.anUnlockableSongsMusicPlayer', 'An unlockable-songs music player: song list, cover art, and playback controls you can fully redesign'), add: () => handleAddElement(UIElementType.MusicGallery) },
        ] },
        { label: t('hc.addGroupGame', 'Game'), items: [
            { key: 'saveSlots', label: t('hc.elSaveSlots', 'Save slots'), title: t('hc.saveSlotsTitle', 'Slots for saving or loading a game, for any screen'), add: () => handleAddElement(UIElementType.SaveSlotGrid) },
            { key: 'character', label: t('hc.character', 'Character'), title: t('hc.showACharacterOrThe', 'Show a character (or the player\'s created character) on this screen'), add: () => handleAddElement(UIElementType.CharacterPreview) },
            { key: 'inventory', label: t('hc.inventory', 'Inventory'), add: () => handleAddElement(UIElementType.Inventory) },
            { key: 'item', label: t('hc.elItem', 'Item'), title: t('hc.showARegistryItemA', 'Show a registry item: a draggable showcase of something the player owns, or a click-to-take pickup'), add: () => handleAddElement(UIElementType.Item) },
            { key: 'meter', label: t('hc.elMeter', 'Meter'), add: () => handleAddElement(UIElementType.Meter) },
            { key: 'timer', label: t('hc.elTimer', 'Timer'), title: t('hc.runsActionsAfterADelay', 'Runs actions after a delay when this screen opens'), add: () => handleAddElement(UIElementType.Timer) },
            { key: 'hotspot', label: t('hc.hotSpot', 'Hot Spot'), title: t('hc.hotSpotTitle', 'An invisible clickable/hoverable area — attach actions to it'), add: () => handleAddElement(UIElementType.HotSpot) },
            { key: 'controls', label: t('movement.touchElement'), add: () => handleAddElement(UIElementType.PlayerControls) },
            { key: 'customizer', label: t('hc.customizer', 'Customizer'), add: () => handleAddElement(UIElementType.Customizer) },
        ] },
        { label: t('hc.addGroupExtensions', 'From extensions'), items: extensionUIElementTypes.map(({ def }) => (
            { key: 'ext:' + def.type, label: (def.icon ? def.icon + ' ' : '') + def.displayName, title: t('hc.fromExtension', 'From extension: {{type}}', { type: def.type }), add: () => handleAddCustomElement(def) }
        )) },
    ];

    const elementRadial = useElementRadial();

    const handleSelectElement = (elementId: VNID, e: React.MouseEvent) => {
        const members = screen ? groupMembers(screen.elements, elementId) as VNID[] : [elementId];
        const withLast = (ids: VNID[]) => [...ids.filter(id => id !== elementId), ...(ids.includes(elementId) ? [elementId] : [])];
        if (e.ctrlKey || e.metaKey) {
            const allIn = members.every(id => selectedElementIds.includes(id));
            setSelectedElementIds(allIn
                ? selectedElementIds.filter(id => !members.includes(id))
                : withLast([...selectedElementIds, ...members.filter(id => !selectedElementIds.includes(id))]));
        } else if (selectedElementIds.includes(elementId)) {
            if (selectedElementIds[selectedElementIds.length - 1] !== elementId) setSelectedElementIds(withLast(selectedElementIds));
        } else {
            setSelectedElementIds(withLast(members));
        }
    };
    const handlePlainClick = (elementId: VNID) => {
        const members = screen ? groupMembers(screen.elements, elementId) as VNID[] : [elementId];
        const same = members.length === selectedElementIds.length && members.every(id => selectedElementIds.includes(id));
        if (!same) setSelectedElementIds([...members.filter(id => id !== elementId), elementId]);
    };

    const handleElementGeometry = (elementId: VNID, updates: { x: number; y: number; width: number; height: number }) => {
        const el = screen?.elements[elementId];
        const isMove = !!el && updates.width === el.width && updates.height === el.height;
        const others = isMove && screen ? selectedElementIds.filter(id => id !== elementId && screen.elements[id] && !screen.elements[id].locked) : [];
        if (!el || !others.length) { handleUpdateElement(elementId, updates); return; }
        const dx = updates.x - el.x, dy = updates.y - el.y;
        const r = (n: number) => Math.round(n * 100) / 100;
        const actions = [
            { type: 'UPDATE_UI_ELEMENT', payload: { screenId: activeScreenId, elementId, updates } },
            ...others.map(id => ({ type: 'UPDATE_UI_ELEMENT', payload: { screenId: activeScreenId, elementId: id, updates: { x: r(screen!.elements[id].x + dx), y: r(screen!.elements[id].y + dy) } } })),
        ];
        flushSync(() => { dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('arrange.moveLabel', 'Move elements'), actions } } as any); });
    };
    const handleDragDelta = (delta: { dx: number; dy: number } | null) => {
        const stage = stageRef.current;
        if (!stage) return;
        if (!delta) { stage.style.removeProperty('--vn-follow-dx'); stage.style.removeProperty('--vn-follow-dy'); return; }
        stage.style.setProperty('--vn-follow-dx', `${delta.dx / 100 * stageSize.width}px`);
        stage.style.setProperty('--vn-follow-dy', `${delta.dy / 100 * stageSize.height}px`);
    };
    const followsDrag = (el: VNUIElement) => selectedElementIds.length > 1 && selectedElementIds.includes(el.id) && !el.locked;
    const overlayArrange = (el: VNUIElement) => ({
        onPlainClick: () => handlePlainClick(el.id),
        onDragDelta: selectedElementIds.length > 1 ? handleDragDelta : undefined,
        followDrag: followsDrag(el),
    });
    const handleOverlayUpdate = (elementId: VNID, updates: { x?: number; y?: number; width?: number; height?: number; points?: number[]; shape?: string }) => {
        const { x, y, width, height } = updates;
        if (x !== undefined && y !== undefined && width !== undefined && height !== undefined && updates.points === undefined && updates.shape === undefined) handleElementGeometry(elementId, { x, y, width, height });
        else handleUpdateInteractive(elementId, updates);
    };

    const applyElementUpdates = (label: string, updates: Record<string, Partial<VNUIElement>>) => {
        const actions = Object.entries(updates).filter(([id]) => screen?.elements[id]).map(([id, u]) => {
            const own = overridesFromEdit(screen!.elements[id], u as Record<string, unknown>);
            return { type: 'UPDATE_UI_ELEMENT', payload: { screenId: activeScreenId, elementId: id, updates: own ? { ...u, styleOverrides: own } : u } };
        });
        if (actions.length) dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label, actions } } as any);
    };

    const handleElementContextMenu = (elementId: VNID, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        elementRadial?.openByElementId(elementId, e.clientX, e.clientY);
    };

    const handleWizardGenerate = (result: UnifiedWizardResult) => {
        if (result.kind === 'player') {
            const applied = reviewTransaction(dispatch, 'Create character setup', dispatch => applyCharacterCreator(result.config, project, dispatch));
            if (!applied) return;
            const { screenId } = applied;
            if (screenId) {
                if (onNavigateToScreen) onNavigateToScreen(screenId);
                else toast.success(t('menuEditor.screenCreated', 'Screen “{{name}}” created — select it in the screens list.', { name: result.config.screenName }));
            }
            return;
        }
        const applied = reviewTransaction(dispatch, 'Create dress-up', dispatch => applyDressUp(result.config, project, dispatch));
        if (!applied) return;
        const { screenId, elementId } = applied;
        if (result.config.target.kind === 'existing-screen') {
            if (elementId) setSelectedElementIds([elementId]);
        } else if (screenId) {
            if (onNavigateToScreen) onNavigateToScreen(screenId);
            else toast.success(t('menuEditor.screenCreated', 'Screen “{{name}}” created — select it in the screens list.', { name: result.config.screenName }));
        }
    };

    const handleCGGalleryGenerate = (config: CGGalleryGeneratedConfig) => projectTransaction(dispatch, 'Create CGGallery', dispatch => {
        const existingCG = project.cgGallery;
        const entryByAsset = new Map(
            (Object.values(existingCG?.entries || {}) as CGGalleryEntry[])
                .filter(e => e.assetId)
                .map(e => [e.assetId as VNID, e])
        );
        const entryPatch: Record<string, CGGalleryEntry> = {};
        const neededVarIds = new Set<VNID>();
        for (const [id, raw] of Object.entries(config.galleryConfig.entries)) {
            const fresh = raw as CGGalleryEntry;
            const existing = fresh.assetId ? entryByAsset.get(fresh.assetId) : undefined;
            if (!existing) {
                entryPatch[id] = fresh;
                if (fresh.unlockVariableId) neededVarIds.add(fresh.unlockVariableId);
                continue;
            }
            const varDeleted = !!existing.unlockVariableId && !project.variables[existing.unlockVariableId];
            if (fresh.unlockVariableId && (varDeleted || (existing.unlockable && !existing.unlockVariableId))) {
                entryPatch[existing.id] = { ...existing, unlockable: true, unlockVariableId: fresh.unlockVariableId };
                neededVarIds.add(fresh.unlockVariableId);
            } else if (!fresh.unlockVariableId && varDeleted) {
                entryPatch[existing.id] = { ...existing, unlockable: false, unlockVariableId: null };
            }
        }

        config.unlockVariables.filter(v => neededVarIds.has(v.id)).forEach(varConfig => {
            dispatch({
                type: 'ADD_VARIABLE',
                payload: {
                    id: varConfig.id,
                    name: varConfig.name,
                    type: 'boolean',
                    defaultValue: false,
                    scope: config.galleryConfig.unlockScope === 'per-save' ? 'global' : 'persistent',
                    unlockMemory: 'remember-on-v1',
                } as VNVariable,
            });
        });

        dispatch({ type: 'UPDATE_PROJECT', payload: { cgGallery: {
            ...config.galleryConfig,
            lockedPlaceholderAssetId: existingCG?.lockedPlaceholderAssetId ?? config.galleryConfig.lockedPlaceholderAssetId,
            viewerBackgroundColor: existingCG?.viewerBackgroundColor ?? config.galleryConfig.viewerBackgroundColor,
            entries: { ...(existingCG?.entries || {}), ...entryPatch },
        } } });

        const screenHasGallery = Object.values(screen.elements || {}).some(
            e => (e as VNUIElement).type === UIElementType.CGGallery
        );
        if (!screenHasGallery) {
            dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: config.galleryElement } });
            const buttonElement = createUIElement(UIElementType.Button, project) as UIButtonElement;
            if (buttonElement) {
                buttonElement.name = 'Close Gallery';
                buttonElement.text = 'Close';
                buttonElement.x = 35;
                buttonElement.y = 90;
                buttonElement.width = 30;
                buttonElement.height = 7;
                buttonElement.actions = [{ type: UIActionType.ReturnToPreviousScreen }];
                dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: buttonElement } });
            }
        }
        return true;
    });

    const handleMusicGalleryGenerate = (config: MusicGalleryGeneratedConfig) => projectTransaction(dispatch, 'Create MusicGallery', dispatch => {
        const existingMusic = project.musicGallery;
        const songByAudio = new Map(
            (Object.values(existingMusic?.entries || {}) as MusicGalleryEntry[])
                .filter(e => e.audioId)
                .map(e => [e.audioId as VNID, e])
        );
        const songPatch: Record<string, MusicGalleryEntry> = {};
        const neededVarIds = new Set<VNID>();
        for (const [id, raw] of Object.entries(config.galleryConfig.entries)) {
            const fresh = raw as MusicGalleryEntry;
            const existing = fresh.audioId ? songByAudio.get(fresh.audioId) : undefined;
            if (!existing) {
                songPatch[id] = fresh;
                if (fresh.unlockVariableId) neededVarIds.add(fresh.unlockVariableId);
                continue;
            }
            const varDeleted = !!existing.unlockVariableId && !project.variables[existing.unlockVariableId];
            if (fresh.unlockVariableId && (varDeleted || (existing.unlockable && !existing.unlockVariableId))) {
                songPatch[existing.id] = { ...existing, unlockable: true, unlockVariableId: fresh.unlockVariableId };
                neededVarIds.add(fresh.unlockVariableId);
            } else if (!fresh.unlockVariableId && varDeleted) {
                songPatch[existing.id] = { ...existing, unlockable: false, unlockVariableId: null };
            }
        }
        config.unlockVariables.filter(v => neededVarIds.has(v.id)).forEach(varConfig => {
            dispatch({
                type: 'ADD_VARIABLE',
                payload: {
                    id: varConfig.id,
                    name: varConfig.name,
                    type: 'boolean',
                    defaultValue: false,
                    scope: 'persistent',
                    unlockMemory: 'remember-on-v1',
                } as VNVariable,
            });
        });

        dispatch({ type: 'UPDATE_PROJECT', payload: { musicGallery: {
            ...config.galleryConfig,
            defaultArtworkAssetId: existingMusic?.defaultArtworkAssetId ?? config.galleryConfig.defaultArtworkAssetId,
            entries: { ...(existingMusic?.entries || {}), ...songPatch },
        } } });
        const screenHasPlayer = Object.values(screen.elements || {}).some(
            e => (e as VNUIElement).type === UIElementType.MusicGallery
        );
        if (!screenHasPlayer) {
            dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: config.galleryElement } });

            const buttonElement = createUIElement(UIElementType.Button, project) as UIButtonElement;
            if (buttonElement) {
                buttonElement.name = 'Close Music Gallery';
                buttonElement.text = 'Close';
                buttonElement.x = 35;
                buttonElement.y = 90;
                buttonElement.width = 30;
                buttonElement.height = 7;
                buttonElement.actions = [{ type: UIActionType.ReturnToPreviousScreen }];
                dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: activeScreenId, element: buttonElement } });
            }
        }
        return true;
    });
    
    const bgAssetId = screen.background.type !== 'color' ? screen.background.assetId : null;
    const bgAsset: any = bgAssetId ? (project.backgrounds[bgAssetId] || project.images?.[bgAssetId] || project.videos[bgAssetId]) : null;
    const bgIsVideo = !!(bgAsset && (bgAsset.isVideo || bgAsset.videoUrl));
    const mainBgVideoUrl = bgIsVideo ? bgAsset.videoUrl : null;
    const mainBgParallax = !screen.lookAround?.enabled && (screen.backgroundParallaxDepth ?? 0) > 0;
    const parallaxActive = !!screen.parallax?.mode && screen.parallax.mode !== 'off';
    const mainBgOpacity = (screen.background as any).opacity;
    const mainBgSeeThrough = mainBgOpacity != null && mainBgOpacity < 1;
    const mainBgAsChild = screen.backgroundLayer != null || !!screen.lookAround?.enabled;
    const getBackground = () => {
        if (mainBgAsChild) return {};
        if (screen.background.type === 'color') {
            return { backgroundColor: mainBgSeeThrough
                ? `color-mix(in srgb, ${screen.background.value} ${Math.round(Math.max(0, mainBgOpacity) * 100)}%, transparent)`
                : screen.background.value };
        }
        if (bgIsVideo) return {};
        if (bgAsset?.imageUrl && !mainBgParallax && !mainBgSeeThrough) return { backgroundImage: `url(${bgAsset.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' };
        return {};
    };

    return (
        <div className="flex-grow flex flex-col gap-4 min-h-0 p-4">
            <Panel 
                title={`Editing Menu: ${screen.name}`} 
                className="flex-1 min-h-0"
            >
                <div className="flex flex-col w-full h-full min-h-0">
                <SelectionToolbar elements={screen.elements} selectedIds={selectedElementIds} onApply={applyElementUpdates} />
                <div className="relative w-full flex-1 min-h-0">
                <div ref={zoomContainerRef} className="w-full h-full flex overflow-auto p-2">
                <div className="bg-slate-900/50 rounded-md relative overflow-hidden" ref={stageRef} data-vn-surface
                    onMouseDown={() => setSelectedElementIds([])}
                    style={{
                        ...getBackground(),
                        isolation: 'isolate',
                        width: viewportSize.width || '100%',
                        height: viewportSize.height || undefined,
                        margin: 'auto',
                        flexShrink: 0,
                        '--font-scale': viewportSize.width > 0 ? viewportSize.width / (project.gameResolution?.width || 1920) : 1,
                    } as React.CSSProperties}
                >
                    <button data-editor-canvas-button
                        aria-pressed={snapEnabled}
                        onMouseDown={e => e.stopPropagation()}
                        onClick={(e) => { e.stopPropagation(); setSnapEnabled(s => !s); }}
                        title={t('menuEditor.snapTip', 'Smart snapping to edges, centers & other elements. Hold Alt while dragging to place freely.')}
                        className="absolute top-1 left-1 px-2 py-1 rounded text-xs font-medium"
                        style={{ zIndex: 8000 }}
                    >
                        {t('menuEditor.snap', 'Snap')}
                    </button>
                    <button data-editor-canvas-button aria-pressed={showEffects} type="button" className="absolute top-1 right-1 rounded bg-slate-900 text-white px-2 py-1 text-xs" style={{zIndex:8000}} onClick={()=>setShowEffects(v=>!v)}>{showEffects ? t('f06.effects.hide','Hide effect sample') : t('f06.effects.show','Show effect sample')}</button>
                    {showEffects && !isPlaying && (()=>{const values=Object.fromEntries(Object.values(project.variables).map((v:VNVariable)=>[v.id,v.defaultValue]));const effects=normalizeOverlayEffects(screen.effects || []).filter(e=>!e.conditions?.length || evaluateEffectConditions(e.conditions,values,project.variables)).map(e=>e.intensityVariableId ? {...e,intensity:resolveVarNumber(values,e.intensityVariableId,e.intensity,{min:0,max:1})} : e);return <div className="absolute inset-0 pointer-events-none" style={{zIndex:40}}><ScreenOverlayEffects effects={effects} width={stageSize.width} height={stageSize.height} className="absolute inset-0 pointer-events-none" /><span className="absolute bottom-1 left-1 bg-black/80 text-white text-xs p-1">{t('f06.effects.sample','Effect sample uses starting variable values. Test play also shows screen changes and glitch distortion.')}</span></div>;})()}
                    {!screen.lookAround?.enabled && <CanvasSnapGuides guides={menuSnapGuides} />}
                    <CanvasEdgeFrame />

                    <LookAroundRoom key={activeScreenId} settings={screen.lookAround} imageUrl={bgAsset?.imageUrl} roomId={'screen:'+activeScreenId} editor worldRef={roomRef} onSize={setRoomSize} onSettingsChange={lookAround=>dispatch({type:'UPDATE_UI_SCREEN',payload:{screenId:activeScreenId,updates:{lookAround}}})}>
                    {screen.lookAround?.enabled && <CanvasSnapGuides guides={menuSnapGuides} />}
                    {mainBgVideoUrl && !isPlaying && (
                        <TrimmedVideo key={`mainbg-${videoReloadNonce}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={mainBgVideoUrl} autoPlay loop={(screen.background as any).loop ?? true} muted trimStart={resolveVideoTrim(screen.background as any, bgAsset).start} trimEnd={resolveVideoTrim(screen.background as any, bgAsset).end} playsInline className="absolute inset-0 w-full h-full object-cover" style={{ zIndex: screenBackgroundZ(screen.backgroundLayer), transform: mainBgParallax ? `scale(${screenParallaxScale(screen.backgroundParallaxDepth, screen.parallax?.intensity, stageSize.width, stageSize.height)})` : undefined, transformOrigin: 'center', opacity: mainBgSeeThrough ? Math.max(0, mainBgOpacity) : undefined }} />
                    )}

                    {!bgIsVideo && (mainBgParallax || mainBgSeeThrough || mainBgAsChild) && bgAsset?.imageUrl && (
                        <div className="absolute inset-0 overflow-hidden" style={{ zIndex: screenBackgroundZ(screen.backgroundLayer) }}>
                            <img src={bgAsset.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ transform: mainBgParallax ? `scale(${screenParallaxScale(screen.backgroundParallaxDepth, screen.parallax?.intensity, stageSize.width, stageSize.height)})` : undefined, transformOrigin: 'center', opacity: mainBgSeeThrough ? Math.max(0, mainBgOpacity) : undefined }} />
                        </div>
                    )}

                    {mainBgAsChild && screen.background.type === 'color' && (
                        <div className="absolute inset-0" style={{ zIndex: screenBackgroundZ(screen.backgroundLayer), backgroundColor: screen.background.value, opacity: mainBgSeeThrough ? Math.max(0, mainBgOpacity) : undefined }} />
                    )}

                    {parallaxActive && (
                        <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-purple-900/80 text-purple-200 text-[10px] font-medium pointer-events-none flex items-center gap-1" style={{ zIndex: 8000 }}>
                            <SparklesIcon className="w-3 h-3" /> {t('menuEditor.parallaxActive', { mode: screen.parallax!.mode })}
                        </div>
                    )}

                    {(screen.additionalBackgrounds || []).map(b => {
                        const planeOpacity = ((b.background as any).opacity != null && (b.background as any).opacity < 1) ? Math.max(0, (b.background as any).opacity) : undefined;
                        if (b.background.type === 'color') {
                            return <div key={b.id} className="absolute inset-0" style={{ zIndex: screenBackgroundZ(b.layer), backgroundColor: b.background.value, opacity: planeOpacity }} />;
                        }
                        const planeAsset: any = b.background.assetId ? (project.backgrounds[b.background.assetId] || project.images?.[b.background.assetId] || project.videos[b.background.assetId]) : null;
                        const planeIsVideo = !!(planeAsset && (planeAsset.isVideo || planeAsset.videoUrl));
                        const url = planeAsset ? (planeIsVideo ? planeAsset.videoUrl : planeAsset.imageUrl) : null;
                        if (!url) return null;
                        const planeScale = b.parallaxDepth && !screen.lookAround?.enabled ? { transform: `scale(${screenParallaxScale(b.parallaxDepth, screen.parallax?.intensity, stageSize.width, stageSize.height)})`, transformOrigin: 'center' } : {};
                        const planeStyle = { ...planeScale, opacity: planeOpacity } as React.CSSProperties;
                        return (
                            <div key={b.id} className="absolute inset-0 overflow-hidden" style={{ zIndex: screenBackgroundZ(b.layer) }}>
                                {planeIsVideo
                                    ? (!isPlaying && <TrimmedVideo key={`v-${videoReloadNonce}`} ref={(el) => { if (el) el.play().catch(() => {}); }} src={url} autoPlay loop={(b.background as any).loop ?? true} muted trimStart={resolveVideoTrim(b.background as any, planeAsset).start} trimEnd={resolveVideoTrim(b.background as any, planeAsset).end} playsInline className="absolute inset-0 w-full h-full object-cover" style={planeStyle} />)
                                    : <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover" style={planeStyle} />}
                            </div>
                        );
                    })}

                    {isReady && stageSize.width > 0 && Object.values(screen.elements).map((element: VNUIElement) => {
                        if (hiddenElementIds?.has(element.id)) return null;
                        if (isHotSpotElement(element) || (isInteractiveElement(element) && ((element.type === UIElementType.draggableImageElement)))) return null;
                        if ((element.type === UIElementType.SaveSlotGrid || element.type === UIElementType.CGGallery || element.type === UIElementType.ChapterSelect || element.type === UIElementType.Inventory)
                            && (element as UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | UIInventoryGridElement).slotLayout === 'free'
                            && (element as UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | UIInventoryGridElement).slotRects?.length) {
                            return (
                                <FreeSlotHandles
                                    key={element.id}
                                    element={element as UISaveSlotGridElement | UICGGalleryElement | UIChapterSelectElement | UIInventoryGridElement}
                                    project={project}
                                    parentSize={stageSize}
                                    isElementSelected={selectedElementIds.includes(element.id)}
                                    focusedSlot={freeSlotFocus}
                                    onSelectSlot={(idx, e) => {
                                        e.stopPropagation();
                                        handleSelectElement(element.id, e);
                                        setFreeSlotFocus(`${element.id}:${idx}`);
                                    }}
                                    onUpdateSlot={(idx, rect) => handleUpdateSlotRect(element.id, idx, rect)}
                                    onContextMenu={(e) => handleElementContextMenu(element.id, e)}
                                    snapEnabled={snapEnabled}
                                    onGuides={setMenuSnapGuides}
                                />
                            );
                        }
                        if (element.type === UIElementType.Customizer && (element as UICustomizerElement).layout === 'free') {
                            const cz = element as UICustomizerElement;
                            const pr = cz.previewRect ?? { x: 8, y: 12, width: 30, height: 76 };
                            const kr = cz.pickersRect ?? { x: 44, y: 12, width: 48, height: 76 };
                            const previewFrameUrl = cz.previewBackgroundImage ? ((project.images[cz.previewBackgroundImage.id] as any)?.imageUrl || (project.backgrounds[cz.previewBackgroundImage.id] as any)?.imageUrl) : null;
                            const pickersFrameUrl = cz.backgroundImage ? ((project.images[cz.backgroundImage.id] as any)?.imageUrl || (project.backgrounds[cz.backgroundImage.id] as any)?.imageUrl) : null;
                            const selected = selectedElementIds.includes(element.id);
                            const boxes: Array<{ field: 'previewRect' | 'pickersRect'; rect: typeof pr; content: React.ReactNode; style: React.CSSProperties }> = [
                                {
                                    field: 'previewRect', rect: pr,
                                    style: {
                                        overflow: 'hidden',
                                        ...(cz.previewBackgroundColor ? { background: cz.previewBackgroundColor } : {}),
                                        ...(previewFrameUrl ? { backgroundImage: `url(${previewFrameUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
                                        ...(cz.previewBorderColor ? { border: `1px solid ${cz.previewBorderColor}` } : {}),
                                        ...(cz.previewBorderRadius !== undefined ? { borderRadius: cz.previewBorderRadius } : {}),
                                    },
                                    content: <CustomizerSprite cz={cz} project={project} bottom />,
                                },
                                {
                                    field: 'pickersRect', rect: kr,
                                    style: {
                                        overflow: 'hidden',
                                        ...(cz.hidePickersPanel ? {} : {
                                            ...(cz.backgroundColor ? { background: cz.backgroundColor } : {}),
                                            ...(pickersFrameUrl ? { backgroundImage: `url(${pickersFrameUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}),
                                            ...(cz.borderColor ? { border: `1px solid ${cz.borderColor}` } : {}),
                                            borderRadius: cz.borderRadius ?? 8,
                                        }),
                                    },
                                    content: <CustomizerPickers cz={cz} project={project} />,
                                },
                            ];
                            return (
                                <React.Fragment key={element.id}>
                                    {boxes.map(b => (
                                        <ResizableDraggable
                                            key={b.field}
                                            x={b.rect.x} y={b.rect.y} width={b.rect.width} height={b.rect.height}
                                            anchorX={0} anchorY={0}
                                            parentSize={stageSize}
                                            isSelected={selected}
                                            onSelect={(e) => { e.stopPropagation(); handleSelectElement(element.id, e); }}
                                            onUpdate={(u) => handleUpdateCustomizerRect(element.id, b.field, u)}
                                            onContextMenu={(e) => handleElementContextMenu(element.id, e)}
                                            zIndex={screenElementZ((element as any).layer)}
                                            snapGrid={1}
                                            snapEnabled={snapEnabled}
                                            onGuides={setMenuSnapGuides}
                                        >
                                            <div className="w-full h-full" style={b.style}>{b.content}</div>
                                        </ResizableDraggable>
                                    ))}
                                </React.Fragment>
                            );
                        }
                        return (
                            <ResizableDraggable
                                key={element.id}
                                x={element.x} y={element.y}
                                width={element.width} height={element.height}
                                anchorX={element.anchorX} anchorY={element.anchorY}
                                parentSize={stageSize}
                                isSelected={selectedElementIds.includes(element.id)}
                                onSelect={(e) => {
                                    e.stopPropagation();
                                    handleSelectElement(element.id, e);
                                }}
                                onUpdate={updates => handleElementGeometry(element.id, updates)}
                                onPlainClick={() => handlePlainClick(element.id)}
                                onDragDelta={selectedElementIds.length > 1 ? handleDragDelta : undefined}
                                followDrag={followsDrag(element)}
                                locked={!!element.locked}
                                onContextMenu={(e) => handleElementContextMenu(element.id, e)}
                                zIndex={screenElementZ((element as any).layer)}
                                snapGrid={1}
                                snapEnabled={snapEnabled}
                                siblings={siblingsFor(element.id)}
                                onGuides={setMenuSnapGuides}
                                contentBox={(element as any).contentBox}
                                rotationDeg={(element as any).rotation || undefined}
                            contentTransform={buildOrientationTransform({ flipX: (element as any).flipX, flipY: (element as any).flipY }) || undefined}
                                overlay={selectedElementIds.length === 1 && selectedElementIds[0] === element.id && (element.type === UIElementType.Button || element.type === UIElementType.Image) ? (
                                    <ContentBoxEditor
                                        box={(element as any).contentBox}
                                        onChange={b => handleUpdateElement(element.id, { contentBox: b } as Partial<VNUIElement>)}
                                        onTrim={elementImageUrl(element) ? (aspect) => trimElementContentBox(element, aspect) : undefined}
                                        onReset={() => handleUpdateElement(element.id, { contentBox: undefined } as Partial<VNUIElement>)}
                                    />
                                ) : undefined}
                            >
                                <SafeUIElementRenderer element={element} project={project} />
                            </ResizableDraggable>
                        );
                    })}

                    {isReady && stageSize.width > 0 && Object.values(screen.elements).map((el: VNUIElement) => {
                        if (hiddenElementIds?.has(el.id)) return null;
                        if (isHotSpotElement(el)) {
                            return (
                                <HotSpotOverlay
                                    key={el.id}
                                    spot={el}
                                    isSelected={selectedElementIds.includes(el.id)}
                                    parentSize={stageSize}
                                    onSelect={(e) => {
                                        e.stopPropagation();
                                        handleSelectElement(el.id, e);
                                    }}
                                    onUpdate={updates => handleOverlayUpdate(el.id, updates)}
                                    arrange={overlayArrange(el)}
                                    onContextMenu={(e) => handleElementContextMenu(el.id, e)}
                                    onRequestDraw={() => setTraceElementId(el.id)}
                                    zIndex={hotSpotZ((el as any).layer)}
                                />
                            );
                        }
                        if (isInteractiveElement(el) && ((el.type === UIElementType.draggableImageElement))) {
                            return (
                                <InteractiveElementOverlay
                                    key={el.id}
                                    element={el}
                                    project={project}
                                    isSelected={selectedElementIds.includes(el.id)}
                                    parentSize={stageSize}
                                    onSelect={(e) => {
                                        e.stopPropagation();
                                        handleSelectElement(el.id, e);
                                    }}
                                    onUpdate={updates => handleOverlayUpdate(el.id, updates)}
                                    arrange={overlayArrange(el)}
                                    onContextMenu={(e) => handleElementContextMenu(el.id, e)}
                                    zIndex={interactiveElementZ((el as any).layer)}
                                />
                            );
                        }
                        return null;
                    })}

                    {traceElementId && (
                        <PolygonTraceOverlay
                            getStageRect={() => (roomRef.current ?? stageRef.current)?.getBoundingClientRect() ?? null}
                            onCommit={res => {
                                handleUpdateInteractive(traceElementId, { x: res.x, y: res.y, width: res.width, height: res.height, shape: 'poly', points: res.points });
                                setTraceElementId(null);
                            }}
                            onCancel={() => setTraceElementId(null)}
                        />
                    )}

                    </LookAroundRoom>
                    {imageMapElementId && screen?.elements?.[imageMapElementId] && (
                        <ImageMapStudio
                            screenId={activeScreenId}
                            elementId={imageMapElementId}
                            onClose={() => setImageMapElementId(null)}
                        />
                    )}
                </div>
                </div>
                <CanvasZoomControls zoom={zoomCtl} realPercent={viewportSize.width > 0 ? Math.round(viewportSize.width / (project.gameResolution?.width || 1920) * 100) : undefined} />
                </div>
                </div>
            </Panel>
            
            <div className="flex-shrink-0 relative flex items-center gap-2">
                <button
                    onClick={() => setAddMenuOpen(open => !open)}
                    aria-expanded={addMenuOpen}
                    aria-haspopup="menu"
                    className="bg-[var(--accent-purple)] hover:opacity-90 px-3 py-2 rounded-md flex items-center gap-2 font-semibold text-xs shadow-md border border-purple-400/30"
                >
                    <PlusIcon /> {t('hc.addElement', 'Add element')} <span aria-hidden="true">▾</span>
                </button>
                <button
                    onClick={() => setShowTemplateSelector(true)}
                    className="px-3 py-2 rounded-md flex items-center gap-2 font-semibold text-xs border border-[var(--border-default)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]"
                >
                    {t('menuEditor.templateWizard', '✨ Template Wizard')}
                </button>
                {addMenuOpen && (
                    <>
                        <div className="fixed inset-0 z-40" onMouseDown={() => setAddMenuOpen(false)} />
                        <div role="menu" className="absolute bottom-full left-0 mb-2 z-50 w-[30rem] max-w-[calc(100vw-2rem)] max-h-[60vh] overflow-y-auto grid grid-cols-2 gap-x-4 gap-y-3 p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shadow-2xl">
                            {addElementGroups.filter(group => group.items.length > 0).map(group => (
                                <div key={group.label}>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">{group.label}</div>
                                    {group.items.map(item => (
                                        <button
                                            key={item.key}
                                            role="menuitem"
                                            title={item.title}
                                            onClick={() => { setAddMenuOpen(false); item.add(); }}
                                            className="w-full text-left px-2 py-1 rounded text-xs hover:bg-[var(--bg-tertiary)] flex items-center gap-1.5"
                                        >
                                            <PlusIcon className="w-3 h-3 flex-shrink-0" /> {item.label}
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
            
            {showTemplateSelector && (
                <div 
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm"
                    onClick={(e) => e.target === e.currentTarget && setShowTemplateSelector(false)}
                >
                    <div className="bg-gradient-to-b from-[var(--bg-tertiary)] to-[var(--bg-secondary)] rounded-xl shadow-2xl w-full max-w-md p-6 m-4 border border-[var(--border-default)]">
                        <h2 className="text-xl font-bold mb-2 text-center">{t('menuEditor.templateWizard')}</h2>
                        <p className="text-sm text-slate-400 text-center mb-6">{t('menuEditor.chooseTemplate')}</p>
                        
                        <div className="space-y-3">
                            <button
                                onClick={() => {
                                    setShowTemplateSelector(false);
                                    setShowWizard(true);
                                }}
                                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 p-4 rounded-lg flex items-center gap-4 text-left transition-all hover:scale-[1.02]"
                            >
                                <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center text-2xl">👤</div>
                                <div>
                                    <div className="font-semibold">{t('menuEditor.charCreator', 'Character Creator & Dress-Up')}</div>
                                    <div className="text-xs text-white/70">{t('menuEditor.charCreatorDesc', 'Let players create their character, or dress up any story character')}</div>
                                </div>
                            </button>
                            
                            <button
                                onClick={() => {
                                    setShowTemplateSelector(false);
                                    setShowCGGalleryWizard(true);
                                }}
                                className="w-full bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 p-4 rounded-lg flex items-center gap-4 text-left transition-all hover:scale-[1.02]"
                            >
                                <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center text-2xl">🖼️</div>
                                <div>
                                    <div className="font-semibold">{t('menuEditor.cgGallery')}</div>
                                    <div className="text-xs text-white/70">{t('menuEditor.cgGalleryDesc')}</div>
                                </div>
                            </button>

                            <button
                                onClick={() => {
                                    setShowTemplateSelector(false);
                                    setShowMusicGalleryWizard(true);
                                }}
                                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 p-4 rounded-lg flex items-center gap-4 text-left transition-all hover:scale-[1.02]"
                            >
                                <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center text-2xl">🎵</div>
                                <div>
                                    <div className="font-semibold">{t('menuEditor.musicGallery', 'Music Gallery')}</div>
                                    <div className="text-xs text-white/70">{t('menuEditor.musicGalleryDesc', 'A jukebox of unlockable songs with cover art and playback controls')}</div>
                                </div>
                            </button>
                        </div>

                        <div className="mt-5" data-screen-templates>
                            <div className="text-xs font-semibold text-white mb-1">{t('screenTemplates.title', 'Screen templates')}</div>
                            <p className="text-[11px] text-slate-400 mb-2">{t('screenTemplates.hint', 'Adds new screens in your project’s style. Your other screens stay as they are.')}</p>
                            <div className="grid grid-cols-2 gap-2">
                                {SCREEN_TEMPLATES.map(tpl => (
                                    <button key={tpl.id} type="button" title={t(tpl.descKey, tpl.desc)}
                                        onClick={() => {
                                            const { actions, firstScreenId } = screenTemplateActions(project, tpl.id as ScreenTemplateId);
                                            const ok = (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('screenTemplates.undoLabel', 'Add screen: {{name}}', { name: t(tpl.nameKey, tpl.name) }), actions } });
                                            setShowTemplateSelector(false);
                                            if (ok !== false && firstScreenId) onNavigateToScreen?.(firstScreenId);
                                        }}
                                        className="text-left p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]">
                                        <div className="text-sm font-medium">{t(tpl.nameKey, tpl.name)}</div>
                                        <div className="text-[11px] text-slate-400">{t(tpl.descKey, tpl.desc)}</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                        
                        <button
                            onClick={() => setShowTemplateSelector(false)}
                            className="w-full mt-6 py-2 text-sm text-slate-400 hover:text-white transition-colors"
                        >
                            {t('menuEditor.cancel')}
                        </button>
                    </div>
                </div>
            )}
            
            {showWizard && (
                <CharacterCreatorWizard
                    isOpen
                    onClose={() => setShowWizard(false)}
                    project={project}
                    currentScreenId={activeScreenId}
                    onGenerate={handleWizardGenerate}
                />
            )}

            <CGGalleryWizard
                isOpen={showCGGalleryWizard}
                onClose={() => setShowCGGalleryWizard(false)}
                project={project}
                screenId={activeScreenId}
                onGenerate={config => handleCGGalleryGenerate(config) === true}
            />

            <MusicGalleryWizard
                isOpen={showMusicGalleryWizard}
                onClose={() => setShowMusicGalleryWizard(false)}
                project={project}
                screenId={activeScreenId}
                onGenerate={config => handleMusicGalleryGenerate(config) === true}
            />

            {systemGenerationReview}
            <SystemWizard
                isOpen={showShopWizard}
                kind="shop"
                project={project}
                onClose={() => setShowShopWizard(false)}
                onGenerate={(result) => reviewTransaction(dispatch, 'Create ' + result.kind, dispatch => applySystemWizardResult(result, project, dispatch))}
            />
            <SystemWizard
                isOpen={showInventoryWizard}
                kind="inventory"
                project={project}
                onClose={() => setShowInventoryWizard(false)}
                onGenerate={(result) => reviewTransaction(dispatch, 'Create ' + result.kind, dispatch => applySystemWizardResult(result, project, dispatch))}
            />
        </div>
    );
};

export default MenuEditor;
