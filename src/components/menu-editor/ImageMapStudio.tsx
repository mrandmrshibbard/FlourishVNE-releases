import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { VNID } from '../../types';
import { draggableImageElementRegion } from '../../features/scene/types';
import { UIAsset, VNUIElement } from '../../features/ui/types';
import { isInteractiveElement } from '../../utils/interactiveElements';
import { resolveFieldUrl } from '../../utils/assetStore';
import ResizableDraggable from './ResizableDraggable';
import { PolygonVertexEditor, PolygonTraceOverlay, DEFAULT_POLY_POINTS, TraceCommitResult } from '../interactive-elements/HotSpotDrawTools';
import ConditionsEditor from '../ui/ConditionsEditor';
import UIActionsListEditor from '../ui/UIActionsListEditor';
import { ColorInput } from '../ui/Form';
import { sameProjectValue } from '../../utils/projectHistory';
import { projectTransaction } from '../../state/projectTransaction';
import { useStudioDraftBoundary } from '../../hooks/useStudioDraftBoundary';
import { assetValues } from '../../utils/assetFolders';

interface Draft {
    image: UIAsset | null;
    hoverImage: UIAsset | null;
    selectedImage: UIAsset | null;
    regions: draggableImageElementRegion[];
}

const newRegionId = (): VNID => `imr-${Math.random().toString(36).substring(2, 9)}`;
const round1 = (v: number) => Math.round(v * 10) / 10;

const inputCls = 'w-full mt-0.5 bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-[var(--text-primary)] text-xs';

const ImageMapStudio: React.FC<{
    screenId: VNID;
    elementId: VNID;
    onClose: () => void;
}> = ({ screenId: requestedScreenId, elementId: requestedElementId, onClose }) => {
    const { project: liveProject, dispatch } = useProject();
    const { t } = useTranslation('ui');
    const [origin] = useState(() => ({ project: liveProject, screenId: requestedScreenId, elementId: requestedElementId,
        element: structuredClone(liveProject.uiScreens[requestedScreenId]?.elements?.[requestedElementId]) }));
    const { project, screenId, elementId } = origin;
    const screen = project.uiScreens[screenId];
    const element: any = origin.element;

    const [initialDraft] = useState<Draft>(() => ({
        image: element?.image ?? null,
        hoverImage: element?.hoverImage ?? null,
        selectedImage: element?.selectedImage ?? null,
        regions: structuredClone(element?.draggableImageElementRegions ?? []),
    }));
    const [draft, setDraft] = useState<Draft>(() => structuredClone(initialDraft));
    const dirty = !sameProjectValue(initialDraft, draft);
    const boundary = useStudioDraftBoundary(dirty, onClose, () => commit(), {recovery:()=>({baseProject:project,projectId:project.id,projectTitle:project.title,label:'Image map: '+(element?.name||elementId),kind:'image-map',guard:{projectId:project.id,path:['uiScreens',screenId,'elements',elementId],value:element},actions:[{type:'UPDATE_UI_ELEMENT',payload:{screenId,elementId,updates:buildUpdates()}}],editorState:draft})});
    const [selectedRegionId, setSelectedRegionId] = useState<VNID | null>(draft.regions[0]?.id ?? null);
    const [showHoverGhost, setShowHoverGhost] = useState(false);
    const [showSelectedGhost, setShowSelectedGhost] = useState(false);
    const [tracing, setTracing] = useState(false);

    const gameW = project.gameResolution?.width || 1920;
    const gameH = project.gameResolution?.height || 1080;
    const elAspect = element ? Math.max(0.1, ((element.width ?? 20) * gameW) / Math.max(1, (element.height ?? 20) * gameH)) : 16 / 9;
    const canvasRef = useRef<HTMLDivElement>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
    useEffect(() => {
        const el = canvasRef.current;
        if (!el) return;
        const measure = () => setCanvasSize({ width: el.clientWidth, height: el.clientHeight });
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const assetUrl = (asset: UIAsset | null): string | null => {
        if (!asset?.id) return null;
        const a: any = (project.images as any)[asset.id] || (project.backgrounds as any)[asset.id];
        const raw = a?.imageUrl || null;
        return raw ? (resolveFieldUrl(project.id, raw) || raw) : null;
    };
    const groundUrl = assetUrl(draft.image);
    const hoverUrl = assetUrl(draft.hoverImage);
    const selectedUrl = assetUrl(draft.selectedImage);

    const imageAssets = useMemo(() => [
        ...assetValues(project.images),
        ...assetValues(project.backgrounds),
    ] as any[], [project.images, project.backgrounds]);

    const targetableElements = useMemo(() =>
        (Object.values(screen?.elements || {}) as VNUIElement[])
            .filter(isInteractiveElement)
            .map(el => ({ id: el.id, name: el.name })),
        [screen?.elements]
    );

    const selectedRegion = draft.regions.find(r => r.id === selectedRegionId) ?? null;

    const updateRegion = (id: VNID, patch: Partial<draggableImageElementRegion>) =>
        setDraft(d => ({ ...d, regions: d.regions.map(r => r.id === id ? { ...r, ...patch } : r) }));

    const makeRegion = (shape: 'rect' | 'circle' | 'poly'): draggableImageElementRegion => ({
        id: newRegionId(),
        name: `${t('imageMapStudio.areaName', 'Area')} ${draft.regions.length + 1}`,
        shape,
        coords: shape === 'rect' ? [30, 30, 40, 40] : shape === 'circle' ? [50, 50, 20] : [...DEFAULT_POLY_POINTS],
        actions: [],
        cursor: 'pointer',
        highlightColor: 'rgba(16,185,129,0.3)',
    });

    const addRegion = (shape: 'rect' | 'circle' | 'poly') => {
        const region = makeRegion(shape);
        setDraft(d => ({ ...d, regions: [...d.regions, region] }));
        setSelectedRegionId(region.id);
    };

    const removeRegion = (id: VNID) => {
        setDraft(d => ({ ...d, regions: d.regions.filter(r => r.id !== id) }));
        if (selectedRegionId === id) setSelectedRegionId(null);
    };

    const commitTrace = (result: TraceCommitResult) => {
        setTracing(false);
        const pts: number[] = [];
        for (let i = 0; i + 1 < result.points.length; i += 2) {
            pts.push(round1(result.x + result.points[i] * result.width / 100));
            pts.push(round1(result.y + result.points[i + 1] * result.height / 100));
        }
        if (pts.length < 6) return;
        if (selectedRegion && selectedRegion.shape === 'poly') {
            updateRegion(selectedRegion.id, { coords: pts });
        } else {
            const region = { ...makeRegion('poly'), coords: pts };
            setDraft(d => ({ ...d, regions: [...d.regions, region] }));
            setSelectedRegionId(region.id);
        }
    };

    function buildUpdates(): Partial<VNUIElement> {
        const updates: Partial<VNUIElement> = {};
        if (!sameProjectValue(draft.image, initialDraft.image)) (updates as any).image = draft.image ?? null;
        if (!sameProjectValue(draft.hoverImage, initialDraft.hoverImage)) (updates as any).hoverImage = draft.hoverImage ?? undefined;
        if (!sameProjectValue(draft.selectedImage, initialDraft.selectedImage)) (updates as any).selectedImage = draft.selectedImage ?? undefined;
        if (!sameProjectValue(draft.regions, initialDraft.regions)) (updates as any).draggableImageElementRegions = draft.regions;
        return updates;
    }
    function commit(): boolean {
        if (!dirty) {onClose();return true;}
        const updates = buildUpdates();
        const accepted = projectTransaction(dispatch, 'Apply image map draft', dispatch => {
            dispatch({
                type: 'UPDATE_UI_ELEMENT',
                payload: {
                    screenId,
                    elementId,
                    updates,
                },
            });
            return true;
        }, { projectId: project.id, path: ['uiScreens', screenId, 'elements', elementId], value: element });
        if (!accepted) return false;
        onClose();
        return true;
    }

    if (!element) return null;

    const body = (
        <div ref={boundary.studioRef} tabIndex={-1} onKeyDown={boundary.onKeyDown} onKeyDownCapture={boundary.onKeyDownCapture} className="fixed inset-0 z-[100000] bg-black/75 flex items-center justify-center" onMouseDown={e => { if (e.target === e.currentTarget) boundary.requestClose(); }}>
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl shadow-2xl w-[96vw] max-w-[1500px] h-[92vh] flex flex-col overflow-hidden">
                {boundary.notice}
                <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-default)]">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">🗺 {t('imageMapStudio.title', 'Image Map')} — {element.name}</h3>
                    <div className="flex items-center gap-2">
                        <button onClick={boundary.requestClose} className="px-3 py-1 rounded text-xs bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('imageMapStudio.cancel', 'Cancel')}</button>
                        <button onClick={boundary.apply} className="px-3 py-1 rounded text-xs bg-emerald-600 text-white hover:bg-emerald-500">{t('imageMapStudio.done', 'Done')}</button>
                    </div>
                </div>

                <div className="flex flex-1 min-h-0">
                    <div className="flex-1 min-w-0 flex items-center justify-center p-4 bg-[var(--bg-primary)]/60">
                        <div
                            ref={canvasRef}
                            className="relative overflow-hidden rounded border border-[var(--border-default)] bg-black/40"
                            style={{
                                aspectRatio: `${elAspect}`,
                                width: `min(100%, calc((92vh - 120px) * ${elAspect}))`,
                                maxHeight: '100%',
                            }}
                        >
                            {groundUrl
                                ? <img src={groundUrl} alt="" className="absolute inset-0 w-full h-full object-contain" draggable={false} />
                                : <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--text-muted)]">{t('imageMapStudio.noGround', 'Pick a background image →')}</div>}
                            {showHoverGhost && hoverUrl && <img src={hoverUrl} alt="" className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ opacity: 0.45 }} draggable={false} />}
                            {showSelectedGhost && selectedUrl && <img src={selectedUrl} alt="" className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ opacity: 0.45 }} draggable={false} />}

                            {canvasSize.width > 0 && draft.regions.map(region => {
                                const isSel = region.id === selectedRegionId;
                                if (region.shape === 'poly') {
                                    return (
                                        <PolygonVertexEditor
                                            key={region.id}
                                            points={region.coords}
                                            parentSize={canvasSize}
                                            selected={isSel}
                                            allowBodyDrag
                                            label={isSel ? region.name : undefined}
                                            fill="rgba(16,185,129,0.2)"
                                            stroke="rgba(16,185,129,0.8)"
                                            onSelect={() => setSelectedRegionId(region.id)}
                                            onCommit={pts => updateRegion(region.id, { coords: pts })}
                                        />
                                    );
                                }
                                const box = region.shape === 'rect'
                                    ? { x: region.coords[0], y: region.coords[1], width: region.coords[2], height: region.coords[3] }
                                    : { x: region.coords[0] - region.coords[2], y: region.coords[1] - region.coords[2], width: region.coords[2] * 2, height: region.coords[2] * 2 };
                                if (!isSel) {
                                    return (
                                        <div key={region.id}
                                            className="absolute border-2 border-dashed border-emerald-400/70 bg-emerald-400/10 cursor-pointer"
                                            style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%`, borderRadius: region.shape === 'circle' ? '50%' : undefined }}
                                            onMouseDown={e => { e.stopPropagation(); setSelectedRegionId(region.id); }}
                                        />
                                    );
                                }
                                return (
                                    <ResizableDraggable
                                        key={region.id}
                                        x={box.x} y={box.y} width={box.width} height={box.height}
                                        anchorX={0} anchorY={0}
                                        parentSize={canvasSize}
                                        isSelected
                                        onSelect={() => {}}
                                        onUpdate={u => {
                                            if (region.shape === 'rect') {
                                                updateRegion(region.id, { coords: [u.x, u.y, u.width, u.height].map(round1) });
                                            } else {
                                                const r = round1(Math.min(u.width, u.height) / 2);
                                                updateRegion(region.id, { coords: [round1(u.x + u.width / 2), round1(u.y + u.height / 2), r] });
                                            }
                                        }}
                                        label={region.name}
                                    >
                                        <div className="w-full h-full border-2 border-emerald-400 bg-emerald-400/15" style={{ borderRadius: region.shape === 'circle' ? '50%' : undefined }} />
                                    </ResizableDraggable>
                                );
                            })}

                            {tracing && (
                                <PolygonTraceOverlay
                                    getStageRect={() => canvasRef.current?.getBoundingClientRect() ?? null}
                                    onCommit={commitTrace}
                                    onCancel={() => setTracing(false)}
                                />
                            )}
                        </div>
                    </div>

                    <div className="w-[340px] shrink-0 border-l border-[var(--border-default)] overflow-y-auto p-3 space-y-3 text-xs">
                        <div className="space-y-1.5">
                            <h4 className="font-bold text-[var(--text-secondary)]">{t('imageMapStudio.images', 'Images')}</h4>
                            {([['image', t('imageMapStudio.groundImage', 'Background image')],
                               ['hoverImage', t('imageMapStudio.hoverImage', 'Hover image (shown piece by piece)')],
                               ['selectedImage', t('imageMapStudio.selectedImage', 'Selected image (for areas turned "on")')]] as const).map(([key, label]) => (
                                <label key={key} className="block text-[var(--text-secondary)]">
                                    {label}
                                    <select className={inputCls} value={(draft as any)[key]?.id || ''}
                                        onChange={e => setDraft(d => ({ ...d, [key]: e.target.value ? { type: 'image', id: e.target.value } : null }))}>
                                        <option value="">{t('imageMapStudio.noImage', 'None')}</option>
                                        {imageAssets.map((a: any) => <option key={a.id} value={a.id}>{a.name || a.id}</option>)}
                                    </select>
                                </label>
                            ))}
                            <div className="flex gap-3 pt-1">
                                <label className="flex items-center gap-1 cursor-pointer text-[var(--text-muted)]">
                                    <input type="checkbox" checked={showHoverGhost} onChange={e => setShowHoverGhost(e.target.checked)} disabled={!hoverUrl} />
                                    {t('imageMapStudio.ghostHover', 'Preview hover')}
                                </label>
                                <label className="flex items-center gap-1 cursor-pointer text-[var(--text-muted)]">
                                    <input type="checkbox" checked={showSelectedGhost} onChange={e => setShowSelectedGhost(e.target.checked)} disabled={!selectedUrl} />
                                    {t('imageMapStudio.ghostSelected', 'Preview selected')}
                                </label>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <h4 className="font-bold text-[var(--text-secondary)]">{t('imageMapStudio.areas', 'Areas')}</h4>
                            <div className="flex gap-1.5 flex-wrap">
                                <button className="px-2 py-0.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-emerald-400" onClick={() => addRegion('rect')}>▭ {t('imageMapStudio.addRect', 'Box')}</button>
                                <button className="px-2 py-0.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-emerald-400" onClick={() => addRegion('circle')}>◯ {t('imageMapStudio.addCircle', 'Circle')}</button>
                                <button className="px-2 py-0.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-emerald-400" onClick={() => addRegion('poly')}>⬠ {t('imageMapStudio.addPoly', 'Shape')}</button>
                                <button className={`px-2 py-0.5 rounded border ${tracing ? 'border-emerald-400 text-emerald-300' : 'border-[var(--border-default)] text-[var(--text-secondary)]'}`} onClick={() => setTracing(v => !v)}>✏ {t('imageMapStudio.draw', 'Draw it')}</button>
                            </div>
                            <div className="space-y-1">
                                {draft.regions.map(r => (
                                    <div key={r.id}
                                        className={`flex items-center justify-between gap-2 rounded px-2 py-1 cursor-pointer ${r.id === selectedRegionId ? 'bg-emerald-600/25 text-emerald-200' : 'bg-[var(--bg-primary)]/60 text-[var(--text-secondary)]'}`}
                                        onClick={() => setSelectedRegionId(r.id)}>
                                        <span className="truncate">{r.name}</span>
                                        <button className="text-[var(--text-muted)] hover:text-rose-400" onClick={e => { e.stopPropagation(); removeRegion(r.id); }}>✕</button>
                                    </div>
                                ))}
                                {!draft.regions.length && <p className="text-[var(--text-muted)]">{t('imageMapStudio.noAreas', 'No areas yet — add one above, or draw it.')}</p>}
                            </div>
                        </div>

                        {selectedRegion && (
                            <div className="space-y-2 border-t border-[var(--border-default)] pt-2">
                                <label className="block text-[var(--text-secondary)]">
                                    {t('imageMapStudio.areaLabel', 'Name')}
                                    <input className={inputCls} value={selectedRegion.name}
                                        onChange={e => updateRegion(selectedRegion.id, { name: e.target.value })} />
                                </label>
                                <label className="block text-[var(--text-secondary)]">
                                    {t('imageMapStudio.tooltip', 'Tooltip (little label on hover)')}
                                    <input className={inputCls} value={selectedRegion.tooltip || ''}
                                        onChange={e => updateRegion(selectedRegion.id, { tooltip: e.target.value || undefined })} />
                                </label>
                                <label className="block text-[var(--text-secondary)]">
                                    {t('imageMapStudio.highlight', 'Highlight color (used when there is no hover image)')}
                                    <ColorInput allowAlpha value={selectedRegion.highlightColor || 'rgba(16,185,129,0.3)'} onChange={v => updateRegion(selectedRegion.id, { highlightColor: v })} />
                                </label>
                                <ConditionsEditor
                                    conditions={selectedRegion.conditions}
                                    project={project}
                                    onChange={c => updateRegion(selectedRegion.id, { conditions: c && c.length ? c : undefined })}
                                    collapsible
                                    title={t('imageMapStudio.conditions', 'Show this area only if…')}
                                />
                                <ConditionsEditor
                                    conditions={selectedRegion.selectedConditions}
                                    project={project}
                                    onChange={c => updateRegion(selectedRegion.id, { selectedConditions: c && c.length ? c : undefined })}
                                    collapsible
                                    title={t('imageMapStudio.selectedConditions', 'Show the selected look while…')}
                                />
                                <UIActionsListEditor
                                    actions={selectedRegion.actions || []}
                                    project={project}
                                    targetableElements={targetableElements}
                                    onChange={a => updateRegion(selectedRegion.id, { actions: a })}
                                    label={t('imageMapStudio.actions', 'When the player clicks this area')}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {boundary.dialog}
        </div>
    );

    return createPortal(body, document.body);
};

export default ImageMapStudio;
