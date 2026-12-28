import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { VNID } from '../../types';
import { VNCharacter, VNCharacterLayer, VNLayerAsset } from '../../features/character/types';
import { layerInPose } from '../../features/character/poseVersions';
import { resolveFieldUrl } from '../../utils/assetStore';
import { sameProjectValue } from '../../utils/projectHistory';
import { readFilesSource } from '../../features/character/import/filesSource';
import { readOraSource } from '../../features/character/import/oraSource';
import { readPsdSource } from '../../features/character/import/psdSource';
import { parseSheetJson, gridDescriptor, frameOrderForTag, SheetParseError } from '../../features/character/import/sheetFormats';
import { readSheetSource } from '../../features/character/import/sheetSource';
import { runSheetAnimationImport, SheetAnimationSpec } from '../../features/character/import/sheetCommit';
import SheetReviewPanel, { SheetAnimUiState } from './SheetReviewPanel';
import { groupSpriteNames, deriveExpressions, partLayerName, tickedFromStart, NameEntry } from '../../features/character/import/nameGrouping';
import { computeResizeTarget } from '../../features/character/import/raster';
import { runSpriteImport } from '../../features/character/import/commit';
import { ImportedDoc, ImportPlan, PlanLayer, PlanExpression, ImportWarning } from '../../features/character/import/types';
import LoadingOverlay from '../ui/LoadingOverlay';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    character: VNCharacter;
    initialFiles?: File[] | null;
    poseId?: VNID | null;
}

const SpriteImportModal: React.FC<Props> = ({ isOpen, onClose, character, initialFiles, poseId }) => {
    const intoPose = poseId && character.poses?.[poseId] ? poseId : null;
    const { project, dispatch, getProject } = useProject();
    const toast = useToast();
    const { t } = useTranslation(['characters']);

    const [doc, setDoc] = useState<ImportedDoc | null>(null);
    const [layers, setLayers] = useState<PlanLayer[]>([]);
    const [expressions, setExpressions] = useState<PlanExpression[]>([]);
    const [resize, setResize] = useState(true);
    const [addToExisting, setAddToExisting] = useState(true);
    const [parsing, setParsing] = useState(false);
    const [busy, setBusy] = useState<{ done: number; total: number; name: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [thumbs, setThumbs] = useState<Record<string, string>>({});
    const [aspectWarning, setAspectWarning] = useState<ImportWarning | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const [sheetImageFile, setSheetImageFile] = useState<File | null>(null);
    const [sheetImageDims, setSheetImageDims] = useState<{ w: number; h: number } | null>(null);
    const [gridSliced, setGridSliced] = useState(false);
    const [sliceOpen, setSliceOpen] = useState(false);
    const [gridCols, setGridCols] = useState(4);
    const [gridRows, setGridRows] = useState(1);
    const [exprEach, setExprEach] = useState(false);
    const [sheetUi, setSheetUi] = useState<SheetAnimUiState>({
        mode: 'sprites', animName: 'Animation', fps: 12, loop: true, trigger: 'manual', tagsOn: {},
    });

    const resizeTarget = useMemo(
        () => (doc ? computeResizeTarget(doc.width, doc.height, project.gameResolution) : null),
        [doc, project.gameResolution],
    );

    const baseNameOf = (f: File) => f.name.replace(/\.[a-z0-9]+$/i, '').trim() || f.name;

    const runAspectGuard = useCallback(async (d: ImportedDoc) => {
        setAspectWarning(null);
        const anyExisting = (Object.values(character.layers ?? {}) as VNCharacterLayer[])
            .flatMap(l => Object.values(l.assets) as VNLayerAsset[])
            .find(a => a.imageUrl);
        if (!anyExisting?.imageUrl) return;
        const url = resolveFieldUrl(project.id, anyExisting.imageUrl);
        if (!url) return;
        const img = new Image();
        await new Promise(res => { img.onload = res; img.onerror = res; img.src = url; });
        if (!img.naturalWidth || !img.naturalHeight) return;
        const existAspect = img.naturalWidth / img.naturalHeight;
        const newAspect = d.width / d.height;
        if (Math.abs(newAspect - existAspect) / existAspect > 0.01) {
            setAspectWarning({
                code: 'aspect-mismatch', severity: 'error',
                message: t('spriteImport.aspectMismatch',
                    'This art is a different shape ({{nw}}×{{nh}}) from {{char}}\'s existing sprites ({{ew}}×{{eh}}). If you import it, the new layers will not line up on stage. Re-export it at the same shape.',
                    { nw: d.width, nh: d.height, ew: img.naturalWidth, eh: img.naturalHeight, char: characterEffectLabel(character) }),
            });
        }
    }, [character, project.id, t]);

    const applySheetDoc = useCallback((d: ImportedDoc, layerName: string) => {
        setDoc(d);
        setLayers([{
            name: layerName,
            mode: 'variants',
            variants: d.layers.map(l => ({
                key: l.key, name: l.name,
                include: !l.warnings.some(w => w.code === 'empty-layer'),
            })),
        }]);
        setExpressions([]);
        setThumbs({});
        setSheetUi({
            mode: (d.sheet?.tags.length || d.sheet?.hasDurations) ? 'animation' : 'sprites',
            animName: layerName,
            fps: 12,
            loop: true,
            trigger: 'manual',
            tagsOn: Object.fromEntries((d.sheet?.tags ?? []).map(tg => [tg.name, true])),
        });
    }, []);

    const parse = useCallback(async (files: File[]) => {
        setParsing(true); setError(null); setAspectWarning(null);
        setSheetImageFile(null); setGridSliced(false); setSliceOpen(false); setExprEach(false);
        try {
            const json = files.find(f => /\.json$/i.test(f.name));
            const psd = files.find(f => /\.psd$/i.test(f.name));
            const ora = files.find(f => /\.ora$/i.test(f.name));
            const imgs = files.filter(f => f.type.startsWith('image/') || /\.(png|webp|jpe?g|gif)$/i.test(f.name));
            await new Promise(r => requestAnimationFrame(() => r(null)));

            let d: ImportedDoc;
            let sheetImg: File | null = null;
            if (json) {
                const desc = parseSheetJson(await json.text());
                sheetImg = imgs.find(f => f.name === desc.imageName)
                    ?? (imgs.length === 1 ? imgs[0] : null);
                if (!sheetImg) {
                    throw new Error(t('sheetImport.imageMissing',
                        'That JSON file describes a sheet picture called "{{name}}" — drop that picture together with the JSON.',
                        { name: desc.imageName || '?' }));
                }
                d = await readSheetSource(sheetImg, desc);
            } else {
                d = psd ? await readPsdSource(psd)
                    : ora ? await readOraSource(ora)
                        : await readFilesSource(files);
            }

            if (d.kind === 'sheet' && sheetImg) {
                applySheetDoc(d, baseNameOf(sheetImg));
            } else {
                if (d.kind === 'files' && d.layers.length === 1 && imgs.length === 1) {
                    setSheetImageFile(imgs[0]);
                    setSheetImageDims({ w: d.width, h: d.height });
                }

                const entries: NameEntry[] = d.layers.map(l => ({
                    key: l.key, name: l.name, groupPath: l.groupPath,
                    sourceOrder: d.kind === 'files' ? undefined : l.order,
                    visible: l.visible,
                }));
                const planned = groupSpriteNames(entries, { useVisibility: d.kind !== 'files' });
                const derived = deriveExpressions(planned);

                setDoc(d);
                setLayers(planned.map(pl => ({
                    name: pl.name,
                    plannedName: pl.name,
                    mode: pl.mode,
                    ambiguous: pl.ambiguous,
                    variants: pl.variants.map(v => ({ key: v.key, name: v.name, include: true })),
                })));
                const has = (Object.values(character.expressions ?? {}) as { name: string }[]).map(e => e.name);
                setExpressions(derived.map(e => ({ ...e, include: tickedFromStart(e.name, has) })));
            }

            await runAspectGuard(d);
        } catch (e: any) {
            if (e instanceof SheetParseError) setError(t(`sheetImport.err_${e.code}`, e.message));
            else setError(e?.message || t('spriteImport.parseFailed', "We couldn't read that file."));
        } finally {
            setParsing(false);
        }
    }, [character, project.id, t, applySheetDoc, runAspectGuard]);

    const doSlice = async () => {
        if (!sheetImageFile || !sheetImageDims || !doc) return;
        setParsing(true); setError(null);
        try {
            const desc = gridDescriptor(sheetImageDims.w, sheetImageDims.h, gridCols, gridRows);
            if (!desc.frames.length) {
                setError(t('sheetImport.gridTooSmall', "That many pieces would make each one smaller than a pixel — try fewer."));
                return;
            }
            const d2 = await readSheetSource(sheetImageFile, desc, { detectEmpty: true });
            doc.dispose();
            applySheetDoc(d2, baseNameOf(sheetImageFile));
            setGridSliced(true);
            setSliceOpen(false);
            await runAspectGuard(d2);
        } catch (e: any) {
            setError(e?.message || t('spriteImport.parseFailed', "We couldn't read that file."));
        } finally {
            setParsing(false);
        }
    };

    useEffect(() => {
        if (isOpen && initialFiles?.length) parse(initialFiles);
    }, [isOpen, initialFiles]);

    useEffect(() => {
        if (!doc) return;
        let cancelled = false;
        (async () => {
            for (const l of doc.layers) {
                if (cancelled) return;
                try {
                    const url = await l.getThumbnail(96);
                    if (!cancelled) setThumbs(prev => ({ ...prev, [l.key]: url }));
                } catch {  }
            }
        })();
        return () => { cancelled = true; };
    }, [doc]);

    useEffect(() => () => { doc?.dispose(); }, [doc]);

    const reset = () => {
        doc?.dispose(); setDoc(null); setLayers([]); setExpressions([]); setThumbs({}); setError(null); setAspectWarning(null);
        setSheetImageFile(null); setGridSliced(false); setSliceOpen(false); setExprEach(false);
    };
    const close = () => { reset(); onClose(); };

    const sheetLayer = doc?.kind === 'sheet' ? layers[0] : undefined;
    const effectiveExpressions: PlanExpression[] = doc?.kind === 'sheet'
        ? (exprEach && sheetUi.mode === 'sprites' && sheetLayer
            ? sheetLayer.variants.filter(v => v.include).map(v => ({
                name: v.name, include: true, selection: { [sheetLayer.name]: v.key },
            }))
            : [])
        : expressions;

    const doImport = async () => {
        if (!doc) return;
        const ac = new AbortController();
        abortRef.current = ac;
        setBusy({ done: 0, total: 1, name: '' });
        try {
            if (doc.kind === 'sheet' && sheetUi.mode === 'animation' && sheetLayer) {
                const fallbackMs = Math.round(1000 / sheetUi.fps);
                const durOf = (frameIdx: number) => doc.sheet?.hasDurations
                    ? (doc.sheet.frameDurationsMs[frameIdx] || fallbackMs)
                    : fallbackMs;
                const idxOf = (key: string) => parseInt(key.slice('sheet-'.length), 10);
                const common = {
                    loop: sheetUi.loop,
                    ...(sheetUi.trigger !== 'manual' ? { trigger: sheetUi.trigger } : {}),
                };
                const activeTags = (doc.sheet?.tags ?? []).filter(tg => sheetUi.tagsOn[tg.name] !== false);
                const specs: SheetAnimationSpec[] = activeTags.length
                    ? activeTags.map(tg => {
                        const order = frameOrderForTag(tg, doc.layers.length);
                        return { name: tg.name, frameKeys: order.map(i => `sheet-${i}`), frameDurationsMs: order.map(durOf), ...common };
                    })
                    : [(() => {
                        const keys = sheetLayer.variants.filter(v => v.include).map(v => v.key);
                        return { name: sheetUi.animName, frameKeys: keys, frameDurationsMs: keys.map(k => durOf(idxOf(k))), ...common };
                    })()];

                const before = { layers: character.layers, expressions: character.expressions, animations: character.animations };
                const res = await runSheetAnimationImport(project, character, {
                    doc, layer: sheetLayer, animations: specs,
                    resizeTo: resize ? resizeTarget : null,
                    addLayerToExistingExpressions: addToExisting,
                }, {
                    signal: ac.signal,
                    onProgress: (done, total, name) => setBusy({ done, total, name }),
                    poseId: intoPose,
                });

                dispatch({
                    type: 'UPDATE_CHARACTER',
                    payload: { characterId: character.id, updates: { layers: res.layers, expressions: res.expressions, animations: res.animations } },
                } as any);
                const madeSheet = madeByImport(['layers', 'expressions', 'animations']);

                toast.success(
                    t('sheetImport.doneAnimation', 'Made {{anims}} animations from {{frames}} frames for {{char}}. Find them under 🎞️ Animations.',
                        { anims: res.animationCount, frames: res.assetCount, char: characterEffectLabel(character) }),
                    {
                        action: {
                            label: t('spriteImport.undo', 'Undo'),
                            onClick: () => undoImport(madeSheet, before),
                        },
                    },
                );
                close();
                return;
            }

            const plan: ImportPlan = {
                doc, layers, expressions: effectiveExpressions,
                resizeTo: resize ? resizeTarget : null,
                addLayersToExistingExpressions: addToExisting,
            };
            const before = { layers: character.layers, expressions: character.expressions };
            const result = await runSpriteImport(project, character, plan, {
                signal: ac.signal,
                onProgress: (done, total, name) => setBusy({ done, total, name }),
                poseId: intoPose,
            });

            dispatch({
                type: 'UPDATE_CHARACTER',
                payload: { characterId: character.id, updates: { layers: result.layers, expressions: result.expressions } },
            } as any);
            const made = madeByImport(['layers', 'expressions']);

            toast.success(
                t('spriteImport.done', 'Imported {{layers}} layers and {{assets}} sprites into {{char}}.',
                    { layers: result.layerCount, assets: result.assetCount, char: characterEffectLabel(character) }),
                {
                    action: {
                        label: t('spriteImport.undo', 'Undo'),
                        onClick: () => undoImport(made, before),
                    },
                },
            );
            close();
        } catch (e: any) {
            if (e?.name === 'AbortError') toast.info(t('spriteImport.cancelled', 'Import cancelled — nothing was changed.'));
            else { setError(e?.message || String(e)); toast.error(t('spriteImport.failed', 'The import failed. Nothing was changed.')); }
        } finally {
            setBusy(null);
            abortRef.current = null;
        }
    };

    const madeByImport = (keys: string[]) => {
        const now: any = (getProject?.() ?? project).characters[character.id];
        return Object.fromEntries(keys.map(key => [key, now?.[key]]));
    };
    const undoImport = (made: Record<string, unknown>, before: Record<string, unknown>) => {
        const now: any = (getProject?.() ?? project).characters[character.id];
        if (!now || Object.keys(made).some(key => !sameProjectValue(now[key], made[key]))) {
            toast.info(t('spriteImport.undoChanged', '{{char}} changed after the import, so this Undo would take that away too. Use Undo (Ctrl+Z) to go back step by step.', { char: characterEffectLabel(character) }));
            return;
        }
        dispatch({ type: 'UPDATE_CHARACTER', payload: { characterId: character.id, updates: before } } as any);
    };

    if (!isOpen) return null;

    const allWarnings: ImportWarning[] = [
        ...(aspectWarning ? [aspectWarning] : []),
        ...(doc?.warnings ?? []),
        ...(doc?.layers ?? []).flatMap(l => l.warnings),
    ];
    const blocking = allWarnings.some(w => w.severity === 'error');
    const totalVariants = layers.reduce((n, l) => n + l.variants.filter(v => v.include).length, 0);

    const setLayerName = (i: number, name: string) =>
        setLayers(prev => prev.map((l, j) => (j === i ? { ...l, name } : l)));
    const toggleVariant = (li: number, vi: number) =>
        setLayers(prev => prev.map((l, j) => j !== li ? l
            : { ...l, variants: l.variants.map((v, k) => (k === vi ? { ...v, include: !v.include } : v)) }));
    const move = (i: number, dir: -1 | 1) => setLayers(prev => {
        const next = [...prev];
        const j = i + dir;
        if (j < 0 || j >= next.length) return prev;
        [next[i], next[j]] = [next[j], next[i]];
        return next;
    });
    const setMode = (i: number, mode: 'variants' | 'parts') =>
        setLayers(prev => prev.map((l, j) => (j === i ? { ...l, mode } : l)));

    const splitOut = (li: number, vi: number) => setLayers(prev => {
        const src = prev[li];
        if (src.variants.length < 2) return prev;
        const v = src.variants[vi];
        const next = [...prev];
        next[li] = { ...src, variants: src.variants.filter((_, k) => k !== vi) };
        next.splice(li + 1, 0, { name: partLayerName(src.name, v.name), mode: 'parts', variants: [v] });
        return next;
    });

    const hasLayer = new Set((Object.values(character.layers ?? {}) as VNCharacterLayer[])
        .filter(l => layerInPose(character, l, intoPose)).map(l => l.name.trim().toLowerCase()));

    const resultingLayerCount = layers.reduce((n, l) => {
        const inc = l.variants.filter(v => v.include).length;
        if (!inc) return n;
        return n + (l.mode === 'parts' ? inc : 1);
    }, 0);

    return createPortal(
        <div className="fixed inset-0 z-[100000] bg-black/70 flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget && !doc && !parsing) close(); }}>
            <div className="rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)' }}
                onClick={e => e.stopPropagation()}>

                <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div>
                        <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            {t('spriteImport.title', 'Import sprites into {{char}}', { char: characterEffectLabel(character) })}
                        </h2>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {doc
                                ? (doc.kind === 'sheet'
                                    ? t('sheetImport.found', 'We cut your sheet into {{frames}} pictures. Check it over, then import.', { frames: doc.layers.length })
                                    : t('spriteImport.found', "We looked at your art and found {{layers}} layers. Check it over, then import.", { layers: layers.length }))
                                : t('spriteImport.hint', 'Drop your layer PNGs, a Photoshop (.psd) / Krita (.ora) file, or a sprite sheet with its JSON file.')}
                        </p>
                        {intoPose && (
                            <p className="text-[11px] font-medium" style={{ color: 'var(--accent-cyan)' }}>
                                {t('spriteImport.intoPose', 'Goes into the “{{pose}}” pose only. Pick Default first to add it to every pose.', { pose: character.poses?.[intoPose]?.name ?? '' })}
                            </p>
                        )}
                    </div>
                    <button onClick={close} style={{ color: 'var(--text-muted)' }}>✕</button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                    {parsing && <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('spriteImport.reading', 'Reading your art…')}</p>}
                    {error && <div className="text-xs p-2 rounded" style={{ background: 'color-mix(in srgb, var(--accent-coral) 18%, transparent)', color: 'var(--accent-coral)' }}>{error}</div>}

                    {sheetImageFile && (gridSliced || (doc?.kind === 'files' && doc.layers.length === 1)) && (
                        <div className="rounded-lg p-2 text-[11px]"
                            style={{ background: 'color-mix(in srgb, var(--accent-lavender) 12%, transparent)', border: '1px solid var(--accent-lavender)' }}>
                            {!sliceOpen ? (
                                <div className="flex items-center justify-between gap-2">
                                    <span style={{ color: 'var(--text-secondary)' }}>
                                        {gridSliced
                                            ? t('sheetImport.slicedNote', 'Sliced into {{cols}} × {{rows}} pieces. Not quite right?', { cols: gridCols, rows: gridRows })
                                            : t('sheetImport.sliceQuestion', 'Is this one picture really many pictures in a grid (a sprite sheet)?')}
                                    </span>
                                    <button onClick={() => setSliceOpen(true)}
                                        className="px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap"
                                        style={{ background: 'var(--accent-lavender)', color: '#fff' }}>
                                        {gridSliced ? t('sheetImport.sliceAgain', 'Slice differently') : t('sheetImport.sliceOpen', 'Slice it up')}
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3 flex-wrap" style={{ color: 'var(--text-secondary)' }}>
                                    <label className="flex items-center gap-1.5">
                                        {t('sheetImport.columns', 'Pictures across')}
                                        <input type="number" min={1} max={64} value={gridCols}
                                            onChange={e => setGridCols(Math.max(1, parseInt(e.target.value) || 1))}
                                            className="w-14 text-xs px-1 py-0.5 rounded"
                                            style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                                    </label>
                                    <label className="flex items-center gap-1.5">
                                        {t('sheetImport.rows', 'Pictures down')}
                                        <input type="number" min={1} max={64} value={gridRows}
                                            onChange={e => setGridRows(Math.max(1, parseInt(e.target.value) || 1))}
                                            className="w-14 text-xs px-1 py-0.5 rounded"
                                            style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                                    </label>
                                    <button onClick={doSlice}
                                        className="px-2 py-1 rounded-md text-[10px] font-semibold"
                                        style={{ background: 'var(--accent-lavender)', color: '#fff' }}>
                                        {t('sheetImport.sliceApply', 'Slice')}
                                    </button>
                                    <button onClick={() => setSliceOpen(false)} className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                        {t('common.cancel', 'Cancel')}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {allWarnings.map((w, i) => (
                        <div key={i} className="text-[11px] p-2 rounded" style={{
                            background: `color-mix(in srgb, ${w.severity === 'error' ? 'var(--accent-coral)' : 'var(--accent-peach)'} 15%, transparent)`,
                            color: w.severity === 'error' ? 'var(--accent-coral)' : 'var(--accent-peach)',
                        }}>
                            {w.severity === 'error' ? '⛔ ' : '⚠ '}{w.message}
                        </div>
                    ))}

                    {doc?.kind === 'sheet' && (
                        <SheetReviewPanel doc={doc} ui={sheetUi} onChange={patch => setSheetUi(prev => ({ ...prev, ...patch }))} />
                    )}

                    {doc && layers.map((l, li) => (
                        <div key={li} className="rounded-lg p-2" style={{ background: 'var(--bg-tertiary)', border: `1px solid ${l.ambiguous ? 'var(--accent-peach)' : 'var(--border-subtle)'}` }}>
                            <div className="flex items-center gap-2 mb-1.5">
                                <div className="flex flex-col">
                                    <button onClick={() => move(li, -1)} disabled={li === 0} className="min-w-8 min-h-8 text-xs disabled:opacity-40" style={{ color: 'var(--text-muted)' }} title={t('spriteImport.moveBack', 'Move further back')}>▲</button>
                                    <button onClick={() => move(li, 1)} disabled={li === layers.length - 1} className="min-w-8 min-h-8 text-xs disabled:opacity-40" style={{ color: 'var(--text-muted)' }} title={t('spriteImport.moveFront', 'Move further front')}>▼</button>
                                </div>
                                <input value={l.name} onChange={e => setLayerName(li, e.target.value)}
                                    className="text-xs font-semibold bg-transparent border-b outline-none px-1 flex-1"
                                    style={{ color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }} />
                                {l.mode === 'variants' && hasLayer.has(l.name.trim().toLowerCase()) && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: 'color-mix(in srgb, var(--accent-mint) 20%, transparent)', color: 'var(--accent-mint)' }}>
                                        {t('spriteImport.mergesInto', 'adds to your existing layer')}
                                    </span>
                                )}

                                {l.variants.length > 1 && (
                                    <div className="flex rounded-md overflow-hidden flex-shrink-0" style={{ border: '1px solid var(--border-subtle)' }}>
                                        {([['variants', t('spriteImport.modeAlternatives', 'Pick one')], ['parts', t('spriteImport.modeParts', 'Stack all')]] as const).map(([m, label]) => (
                                            <button key={m} onClick={() => setMode(li, m)}
                                                title={m === 'variants'
                                                    ? t('spriteImport.modeAlternativesHint', 'These are alternatives — the character shows ONE of them at a time (e.g. happy eyes OR sad eyes).')
                                                    : t('spriteImport.modePartsHint', 'These are pieces that build one thing — they all show together (e.g. the whites, iris and pupil of an eye). Each becomes its own layer.')}
                                                className="text-[9px] px-1.5 py-0.5"
                                                style={{
                                                    background: l.mode === m ? 'var(--accent-lavender)' : 'transparent',
                                                    color: l.mode === m ? '#fff' : 'var(--text-muted)',
                                                }}>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {l.mode === 'parts' && l.variants.length > 1 && (
                                <p className="text-[10px] mb-1.5" style={{ color: 'var(--accent-mint)' }}>
                                    {t('spriteImport.partsNote', 'These all show together — each becomes its own layer ({{names}}).',
                                        { names: l.variants.filter(v => v.include).map(v => partLayerName(l.name, v.name)).join(', ') })}
                                </p>
                            )}

                            {l.mode === 'variants' && l.variants.length > 1 && (
                                <p className="text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                                    {t('spriteImport.variantsNote', 'The character shows ONE of these at a time. If they are really pieces that stack together (like the whites, iris and pupil of an eye), switch to "Stack all" — or give a single image its own layer with "Own layer".')}
                                </p>
                            )}

                            <div className="flex flex-wrap gap-1.5">
                                {l.variants.map((v, vi) => (
                                    <div key={v.key} className="flex items-center rounded overflow-hidden"
                                        style={{
                                            background: v.include ? 'color-mix(in srgb, var(--accent-lavender) 18%, transparent)' : 'transparent',
                                            border: `1px solid ${v.include ? 'var(--accent-lavender)' : 'var(--border-subtle)'}`,
                                            opacity: v.include ? 1 : 0.5,
                                        }}>
                                        <button onClick={() => toggleVariant(li, vi)}
                                            title={t('spriteImport.toggleHint', 'Include or skip this image')}
                                            className="flex items-center gap-1 px-1.5 py-1 text-[10px]"
                                            style={{ color: v.include ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                            {thumbs[v.key]
                                                ? <img src={thumbs[v.key]} alt="" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                                                : <span style={{ width: 22, height: 22, display: 'inline-block' }} />}
                                            {v.name}
                                        </button>
                                        {l.variants.length > 1 && (
                                            <button onClick={() => splitOut(li, vi)}
                                                title={t('spriteImport.splitOutHint', 'Give this image its own layer, so it always shows instead of being one of the choices')}
                                                className="px-1.5 py-1 text-[10px] font-semibold whitespace-nowrap hover:brightness-125"
                                                style={{
                                                    color: 'var(--accent-mint)',
                                                    borderLeft: '1px solid var(--border-subtle)',
                                                    background: 'color-mix(in srgb, var(--accent-mint) 14%, transparent)',
                                                }}>
                                                ⤴ {t('spriteImport.splitOut', 'Own layer')}
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    {doc && expressions.length > 0 && (
                        <div className="rounded-lg p-2" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)' }}>
                            <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                                {t('spriteImport.expressions', 'Expressions we spotted')}
                            </p>
                            <p className="text-[10px] mb-1.5" style={{ color: 'var(--text-muted)' }}>
                                {t('spriteImport.expressionsHint', 'We matched up names across your layers — e.g. happy eyes + a happy mouth make a "Happy" expression.')}
                                {Object.keys(character.expressions ?? {}).length > 0 && ' ' + t('spriteImport.expressionsKeep', 'Ones you already have keep their other pictures. New ones start from how the character looks now.')}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {expressions.map((e, i) => (
                                    <button key={i} onClick={() => setExpressions(prev => prev.map((x, j) => (j === i ? { ...x, include: !x.include } : x)))}
                                        className="px-2 py-0.5 rounded-full text-[10px]"
                                        style={{
                                            background: e.include ? 'color-mix(in srgb, var(--accent-pink) 18%, transparent)' : 'transparent',
                                            border: `1px solid ${e.include ? 'var(--accent-pink)' : 'var(--border-subtle)'}`,
                                            color: e.include ? 'var(--accent-pink)' : 'var(--text-muted)',
                                        }}>
                                        {e.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {doc && (
                        <div className="space-y-1.5">
                            {resizeTarget && (
                                <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={resize} onChange={e => setResize(e.target.checked)} />
                                    {t('spriteImport.resize', 'Shrink to fit your game ({{fw}}×{{fh}} → {{tw}}×{{th}}) — keeps your project small',
                                        { fw: doc.width, fh: doc.height, tw: resizeTarget.width, th: resizeTarget.height })}
                                </label>
                            )}
                            {Object.keys(character.expressions ?? {}).length > 0 && (
                                <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={addToExisting} onChange={e => setAddToExisting(e.target.checked)} />
                                    {t('spriteImport.addToExisting', 'Add the new layers to expressions this character already has')}
                                </label>
                            )}
                            {doc.kind === 'sheet' && sheetUi.mode === 'sprites' && (
                                <label className="flex items-center gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                                    <input type="checkbox" checked={exprEach} onChange={e => setExprEach(e.target.checked)} />
                                    {t('sheetImport.exprEach', 'Also make an expression for each picture, so you can pick any frame in your story')}
                                </label>
                            )}
                        </div>
                    )}
                </div>

                <div className="px-4 py-3 border-t flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {doc && t('spriteImport.summary', '{{layers}} layers · {{variants}} sprites · {{exprs}} expressions',
                            { layers: resultingLayerCount, variants: totalVariants, exprs: effectiveExpressions.filter(e => e.include).length })}
                    </span>
                    <div className="flex gap-2">
                        <button onClick={close} className="px-3 py-1.5 rounded-md text-xs border"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                            {t('common.cancel', 'Cancel')}
                        </button>
                        <button onClick={doImport} disabled={!doc || blocking || !totalVariants}
                            className="px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-40"
                            style={{ background: 'var(--accent-purple)', color: '#fff' }}>
                            {t('spriteImport.import', 'Import')}
                        </button>
                    </div>
                </div>
            </div>

            <LoadingOverlay
                isVisible={!!busy}
                message={t('spriteImport.importing', 'Importing your sprites…')}
                progress={busy ? (busy.done / Math.max(1, busy.total)) * 100 : 0}
                subMessage={busy?.name}
            />
        </div>,
        document.body,
    );
};

export default SpriteImportModal;
